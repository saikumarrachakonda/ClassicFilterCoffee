import dotenv from 'dotenv';
import { createApp } from './app.js';

dotenv.config();

const PORT = process.env.PORT || 3001;
const app = createApp();

app.listen(PORT, () => {
    console.log(`Contact API listening on port ${PORT}`);
    if (!process.env.SMTP_HOST) {
        console.log('SMTP not configured — messages will only be logged to the console.');
    }
});
