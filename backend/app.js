import express from 'express';
import cors from 'cors';
import nodemailer from 'nodemailer';
import { Redis } from '@upstash/redis';

const app = express();

const redis = process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? Redis.fromEnv()
    : null;

app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(express.json());

const rateLimit = new Map();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateBody(body) {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
    const message = typeof body.message === 'string' ? body.message.trim() : '';

    const errors = {};
    if (!name || name.length > 100) errors.name = 'Name is required (max 100 chars).';
    if (!email || !EMAIL_REGEX.test(email) || email.length > 254) errors.email = 'A valid email is required.';
    if (!subject || subject.length > 150) errors.subject = 'Subject is required (max 150 chars).';
    if (!message || message.length > 5000) errors.message = 'Message is required (max 5000 chars).';

    return { value: { name, email, subject, message }, errors };
}

function getClientIp(req) {
    return (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').toString().split(',')[0].trim();
}

function isRateLimited(ip) {
    const now = Date.now();
    const windowMs = Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000;
    const max = Number(process.env.RATE_LIMIT_MAX) || 5;
    const entry = rateLimit.get(ip);

    if (!entry || now - entry.timestamp > windowMs) {
        rateLimit.set(ip, { count: 1, timestamp: now });
        return false;
    }

    entry.count += 1;
    if (entry.count > max) return true;
    return false;
}

app.get('/', (req, res) => {
    res.json({ service: 'Classic Filter Coffee contact API', health: '/api/health', contact: '/api/contact' });
});

app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
});

app.get('/api/visits', async (req, res) => {
    if (!redis) {
        return res.json({ count: 0, dev: true });
    }
    try {
        const count = await redis.incr('site:visits');
        res.json({ count });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to read visit count.' });
    }
});

app.post('/api/contact', async (req, res) => {
    const ip = getClientIp(req);
    if (isRateLimited(ip)) {
        return res.status(429).json({ error: 'Too many messages. Please try again later.' });
    }

    const { value, errors } = validateBody(req.body || {});
    if (Object.keys(errors).length > 0) {
        return res.status(400).json({ error: 'Validation failed.', fields: errors });
    }

    const enabled = process.env.SMTP_HOST ? true : false;
    let result;

    if (enabled) {
        const transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST,
            port: Number(process.env.SMTP_PORT) || 587,
            secure: (process.env.SMTP_SECURE || 'false').toLowerCase() === 'true',
            auth: {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASS
            }
        });

        const to = process.env.CONTACT_TO || process.env.SMTP_USER || 'support@classicfiltercoffee.com';

        await transporter.sendMail({
            from: process.env.SMTP_FROM || value.email,
            to,
            replyTo: value.email,
            subject: `[Website] ${value.subject}`,
            text: `Name: ${value.name}\nEmail: ${value.email}\nSubject: ${value.subject}\n\n${value.message}`
        });

        result = { delivered: true };
    } else {
        console.log(`[contact] ${new Date().toISOString()} from ${value.name} <${value.email}>`);
        console.log(`[contact] subject: ${value.subject}`);
        console.log(`[contact] message: ${value.message}`);
        result = { delivered: false, dev: true };
    }

    res.status(200).json({ ok: true, ...result });
});

app.use((req, res) => {
    res.status(404).json({ error: 'Not found.' });
});

app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong.' });
});

export default app;
