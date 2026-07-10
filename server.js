const express = require('express');
const cors = require('cors');
const mineflayer = require('mineflayer');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors({
    origin: '*',
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type']
}));
app.use(express.json());

// Serwuj pliki statyczne z folderu public
app.use(express.static(path.join(__dirname, 'public')));

// ============================================================
// DANE
// ============================================================

const VERSIONS = [
    { protocol: 47, name: '1.8.x', support: 1 },
    { protocol: 107, name: '1.9.x', support: 2 },
    { protocol: 210, name: '1.10.x', support: 2 },
    { protocol: 315, name: '1.11.x', support: 2 },
    { protocol: 340, name: '1.12.x', support: 2 },
    { protocol: 393, name: '1.13.x', support: 2 },
    { protocol: 404, name: '1.13.2', support: 2 },
    { protocol: 477, name: '1.14.x', support: 2 },
    { protocol: 490, name: '1.14.4', support: 2 },
    { protocol: 573, name: '1.15.x', support: 2 },
    { protocol: 575, name: '1.15.2', support: 2 },
    { protocol: 735, name: '1.16.x', support: 2 },
    { protocol: 736, name: '1.16.1', support: 2 },
    { protocol: 751, name: '1.16.2', support: 2 },
    { protocol: 753, name: '1.16.3', support: 2 },
    { protocol: 754, name: '1.16.5', support: 1 },
    { protocol: 755, name: '1.17.x', support: 2 },
    { protocol: 756, name: '1.17.1', support: 2 },
    { protocol: 757, name: '1.18.x', support: 2 },
    { protocol: 758, name: '1.18.2', support: 2 },
    { protocol: 759, name: '1.19.x', support: 2 },
    { protocol: 760, name: '1.19.2', support: 2 },
    { protocol: 761, name: '1.19.3', support: 3 },
    { protocol: 762, name: '1.19.4', support: 1 },
    { protocol: 763, name: '1.20.x', support: 1 },
    { protocol: 764, name: '1.20.2', support: 2 },
    { protocol: 765, name: '1.20.4', support: 2 },
    { protocol: 766, name: '1.20.5', support: 3 },
    { protocol: 767, name: '1.21.x', support: 3 },
    { protocol: 768, name: '1.21.2', support: 3 },
    { protocol: 769, name: '1.21.3', support: 3 },
    { protocol: 770, name: '1.21.4', support: 1 },
    { protocol: 771, name: '1.21.5', support: 3 },
    { protocol: 772, name: '1.21.6', support: 3 },
    { protocol: 773, name: '1.21.7', support: 3 },
    { protocol: 774, name: '1.21.8', support: 3 },
    { protocol: 775, name: '1.21.9', support: 3 },
    { protocol: 776, name: '1.21.10', support: 3 },
    { protocol: 777, name: '1.21.11', support: 3 }
];

const PLANS = {
    free: { amount: 30, time: 60, chat: false },
    pro: { amount: 200, time: 300, chat: true },
    diamond: { amount: 450, time: 600, chat: true }
};

// Aktywne boty i logi
let activeBots = [];
let botLogs = [];
let sessions = {};

// ============================================================
// ENDPOINTY API (dla Twojego frontendu)
// ============================================================

// Walidacja tokena
app.post('/account/validate', (req, res) => {
    res.json({
        ok: true,
        plan: 'free',
        plans: PLANS,
        versions: VERSIONS,
        defaultversion: 770,
        maintenance: false
    });
});

// Tworzenie sesji
app.post('/account/create', (req, res) => {
    const token = uuidv4();
    sessions[token] = { token, createdAt: Date.now() };
    res.json({
        code: token,
        verified: false,
        expiresIn: 300
    });
});

// Status sesji
app.post('/account/status', (req, res) => {
    const { code } = req.body;
    if (sessions[code]) {
        res.json({
            success: true,
            token: code
        });
    } else {
        res.json({ success: false });
    }
});

// ============================================================
// START BOTÓW - PRAWDZIWE ŁĄCZENIE
// ============================================================
app.post('/start_bot', async (req, res) => {
    const { ip, amount, time, message, version, token } = req.body;

    console.log(`🚀 START: ${amount} botów na ${ip}, wersja ${version}, czas ${time}s`);

    if (!ip) {
        return res.status(400).json({ error: 'Brak IP serwera' });
    }

    // Parsowanie IP:port
    let host = ip;
    let port = 25565;
    if (ip.includes(':')) {
        const parts = ip.split(':');
        host = parts[0];
        port = parseInt(parts[1]) || 25565;
    }

    const bots = [];
    const errors = [];

    // Tworzenie botów
    for (let i = 0; i < Math.min(amount, 30); i++) {
        const username = `Bot_${Math.random().toString(36).substring(2, 8)}`;
        
        try {
            const bot = mineflayer.createBot({
                host: host,
                port: port,
                username: username,
                version: version ? String(version) : '1.20.4',
                auth: 'offline'
            });

            bot.on('login', () => {
                console.log(`✅ ${username} zalogowany na ${host}`);
            });

            bot.on('spawn', () => {
                console.log(`✅ ${username} pojawił się na serwerze`);
                if (message && message.trim()) {
                    setTimeout(() => {
                        bot.chat(message);
                        console.log(`💬 ${username}: "${message}"`);
                    }, 2000);
                }
            });

            bot.on('error', (err) => {
                console.error(`❌ ${username}: ${err.message}`);
                errors.push(`${username}: ${err.message}`);
            });

            bot.on('end', (reason) => {
                console.log(`⏹ ${username} rozłączony: ${reason || 'koniec'}`);
            });

            bots.push(bot);
            activeBots.push(bot);

        } catch (err) {
            errors.push(err.message);
            console.error(`❌ Błąd tworzenia bota ${username}:`, err.message);
        }
    }

    // Zapisz log
    if (bots.length > 0) {
        botLogs.push({
            logID: uuidv4(),
            userID: token || 'demo',
            ip: host,
            plan: 'free',
            time: new Date().toISOString(),
            sizeB: 1024,
            discordname: 'User'
        });
    }

    // Auto-stop po czasie
    if (time > 0 && bots.length > 0) {
        setTimeout(() => {
            bots.forEach(b => {
                try { b.end('Koniec czasu'); } catch (e) {}
            });
            console.log(`⏹ Zatrzymano ${bots.length} botów po ${time}s`);
            // Usuń z listy aktywnych
            activeBots = activeBots.filter(b => !bots.includes(b));
        }, time * 1000);
    }

    if (bots.length > 0) {
        res.json({
            success: true,
            text: `Uruchomiono ${bots.length} botów na ${host}`,
            bots: bots.length,
            errors: errors.length > 0 ? errors : undefined
        });
    } else {
        res.status(500).json({
            error: 'Nie udało się uruchomić żadnego bota',
            details: errors
        });
    }
});

// ============================================================
// STOP BOTÓW
// ============================================================
app.post('/stop_bot', (req, res) => {
    let count = 0;
    activeBots.forEach(bot => {
        try {
            bot.end('Zatrzymano ręcznie');
            count++;
        } catch (e) {}
    });
    activeBots = [];
    console.log(`⏹ Zatrzymano ${count} botów`);
    res.json({ success: true, stopped: count });
});

// ============================================================
// POBIERZ LOGI
// ============================================================
app.get('/get_logs', (req, res) => {
    res.json({ logs: botLogs.slice(-20) });
});

// ============================================================
// EVENT STREAM (SSE) - ZASOBY I STATUS
// ============================================================
app.get('/server_resources/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', '*');

    let ram = 4.2;
    let cpu = 12;
    let viewerCount = 3;

    const interval = setInterval(() => {
        // Symulacja zasobów
        ram += (Math.random() - 0.5) * 0.4;
        cpu += (Math.random() - 0.5) * 3;
        ram = Math.max(1, Math.min(8, ram));
        cpu = Math.max(2, Math.min(60, cpu));

        // Zasoby
        res.write(`event: resources\n`);
        res.write(`data: ${JSON.stringify({
            used_ram: Math.round(ram * 100) / 100,
            max_ram: 8,
            unit: 'GB',
            used_cpu: Math.round(cpu),
            max_cpu: 100
        })}\n\n`);

        // Widzowie
        viewerCount += Math.round(Math.random() - 0.5);
        viewerCount = Math.max(1, Math.min(10, viewerCount));
        const viewers = [];
        for (let i = 0; i < viewerCount; i++) {
            viewers.push({
                id: `User${i+1}`,
                plan: ['free', 'pro', 'diamond'][Math.floor(Math.random() * 3)]
            });
        }
        res.write(`event: viewers\n`);
        res.write(`data: ${JSON.stringify({ id: viewers })}\n\n`);

        // Konsola
        const msgs = [
            `📊 RAM: ${Math.round(ram)}GB, CPU: ${Math.round(cpu)}%`,
            `👥 Online: ${viewerCount} osób`,
            `🤖 Aktywne boty: ${activeBots.length}`,
            `✅ Serwer działa stabilnie`
        ];
        res.write(`event: console\n`);
        res.write(`data: ${JSON.stringify({ 
            text: msgs[Math.floor(Math.random() * msgs.length)] 
        })}\n\n`);

        // Stop (czy można zatrzymać)
        res.write(`event: stop\n`);
        res.write(`data: ${JSON.stringify({ 
            canStop: activeBots.length > 0 
        })}\n\n`);

        // Notification (sporadycznie)
        if (Math.random() < 0.08) {
            const notifications = [
                '📢 Nowy bot dołączył!',
                '✅ Serwer działa stabilnie',
                '🔧 Ktoś używa maszynki',
                '💡 Pamiętaj o limitach!'
            ];
            res.write(`event: notification\n`);
            res.write(`data: ${JSON.stringify({ 
                text: notifications[Math.floor(Math.random() * notifications.length)] 
            })}\n\n`);
        }

    }, 2000);

    req.on('close', () => {
        clearInterval(interval);
        res.end();
    });
});

// ============================================================
// URUCHOMIENIE
// ============================================================
app.listen(PORT, '0.0.0.0', () => {
    console.log(`✅ Backend działa na porcie ${PORT}`);
    console.log(`📋 Wersje: ${VERSIONS.length}`);
    console.log(`🌐 Serwer dostępny na http://localhost:${PORT}`);
});
