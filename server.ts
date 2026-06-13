
import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs/promises';
import { google } from 'googleapis';
import cookieSession from 'cookie-session';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

// OAuth Config
const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3000/auth/callback'
);

// Middleware
app.use(express.json({ limit: '50mb' }));
app.use(cookieSession({
    name: 'session',
    keys: [process.env.SESSION_SECRET || 'secret'],
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    secure: true,
    sameSite: 'none'
}));

// Auth Routes
app.get('/api/auth/url', (req, res) => {
    const url = oauth2Client.generateAuthUrl({
        access_type: 'offline',
        scope: [
            'https://www.googleapis.com/auth/userinfo.profile',
            'https://www.googleapis.com/auth/userinfo.email',
            'https://www.googleapis.com/auth/drive.file'
        ],
        prompt: 'consent'
    });
    res.json({ url });
});

app.get('/auth/callback', async (req, res) => {
    const { code } = req.query;
    try {
        const { tokens } = await oauth2Client.getToken(code as string);
        req.session!.tokens = tokens;
        
        // Get user info
        oauth2Client.setCredentials(tokens);
        const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client });
        const { data: userInfo } = await oauth2.userinfo.get();
        req.session!.user = userInfo;

        res.send(`
            <html>
                <body>
                    <script>
                        if (window.opener) {
                            window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS' }, '*');
                            window.close();
                        } else {
                            window.location.href = '/';
                        }
                    </script>
                    <p>Authentication successful. This window should close automatically.</p>
                </body>
            </html>
        `);
    } catch (error) {
        console.error('Auth error:', error);
        res.status(500).send('Authentication failed');
    }
});

app.get('/api/auth/user', (req, res) => {
    res.json(req.session?.user || null);
});

app.post('/api/auth/logout', (req, res) => {
    req.session = null;
    res.json({ success: true });
});

// Drive Sync Routes
app.get('/api/drive/data', async (req, res) => {
    if (!req.session?.tokens) return res.status(401).json({ error: 'Unauthorized' });

    try {
        oauth2Client.setCredentials(req.session.tokens);
        const drive = google.drive({ version: 'v3', auth: oauth2Client });
        
        // Find the file
        const response = await drive.files.list({
            q: "name = 'recipe_manager_data.json' and trashed = false",
            fields: 'files(id, name)',
            spaces: 'drive'
        });

        const files = response.data.files;
        if (!files || files.length === 0) {
            return res.json(null);
        }

        const fileId = files[0].id!;
        const fileContent = await drive.files.get({
            fileId: fileId,
            alt: 'media'
        });

        res.json(fileContent.data);
    } catch (error) {
        console.error('Drive fetch error:', error);
        res.status(500).json({ error: 'Failed to fetch from Drive' });
    }
});

app.post('/api/drive/data', async (req, res) => {
    if (!req.session?.tokens) return res.status(401).json({ error: 'Unauthorized' });

    try {
        oauth2Client.setCredentials(req.session.tokens);
        const drive = google.drive({ version: 'v3', auth: oauth2Client });
        const content = JSON.stringify(req.body);

        // Find existing file
        const listResponse = await drive.files.list({
            q: "name = 'recipe_manager_data.json' and trashed = false",
            fields: 'files(id, name)',
            spaces: 'drive'
        });

        const files = listResponse.data.files;
        if (files && files.length > 0) {
            // Update existing
            await drive.files.update({
                fileId: files[0].id!,
                media: {
                    mimeType: 'application/json',
                    body: content
                }
            });
        } else {
            // Create new
            await drive.files.create({
                requestBody: {
                    name: 'recipe_manager_data.json',
                    mimeType: 'application/json'
                },
                media: {
                    mimeType: 'application/json',
                    body: content
                }
            });
        }

        res.json({ success: true });
    } catch (error) {
        console.error('Drive save error:', error);
        res.status(500).json({ error: 'Failed to save to Drive' });
    }
});

// Vite Integration
if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
    });
    app.use(vite.middlewares);
} else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
    });
}

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
