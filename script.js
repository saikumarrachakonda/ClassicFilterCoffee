const contactForm = document.getElementById('contactForm');
const API_URL = 'https://classic-filter-coffee.vercel.app/api/contact';
const VISITS_URL = 'https://classic-filter-coffee.vercel.app/api/visits';

async function loadVisitCount() {
    const el = document.getElementById('visitCount');
    try {
        const response = await fetch(VISITS_URL, { cache: 'no-store' });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (data && typeof data.count === 'number') el.textContent = data.count.toLocaleString();
    } catch {
        el.textContent = '';
    }
}

loadVisitCount();

function showToast(message) {
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    document.body.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('show'));
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3500);
}

contactForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const submitBtn = contactForm.querySelector('.btn-primary');
    const formData = new FormData(contactForm);

    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending...';

    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: formData.get('name'),
                email: formData.get('email'),
                subject: formData.get('subject'),
                message: formData.get('message')
            })
        });

        if (!response.ok) {
            const data = await response.json().catch(() => ({}));
            throw new Error(data.error || 'Failed to send your message.');
        }

        showToast('Thank you! We\'ll get back to you soon.');
        contactForm.reset();
    } catch (err) {
        showToast(err.message || 'Something went wrong. Please try again.');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Send Message';
    }
});

document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
        e.preventDefault();
        const target = document.querySelector(anchor.getAttribute('href'));
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
});

const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
        if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
        }
    });
}, { threshold: 0.1 });

document.querySelectorAll('.menu-item, .about-content, .contact-content').forEach((el) => {
    observer.observe(el);
});
