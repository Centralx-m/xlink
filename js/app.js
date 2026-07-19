/**
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 * TCHAT — Main Application Loader
 * Loads all self-contained components
 * ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 */

console.log('🚀 TCHAT v2.0 — Powered by TAAGC ICT Centre');

// ─── Theme Toggle ───
let currentTheme = 'dark';

function toggleTheme() {
    const body = document.body;
    if (currentTheme === 'dark') {
        body.classList.remove('theme-dark');
        body.classList.add('theme-light');
        currentTheme = 'light';
    } else {
        body.classList.remove('theme-light');
        body.classList.add('theme-dark');
        currentTheme = 'dark';
    }
    localStorage.setItem('tchat-theme', currentTheme);
    console.log(`🎨 Theme switched to: ${currentTheme}`);
}

// ─── Load Theme from localStorage ───
function loadTheme() {
    const saved = localStorage.getItem('tchat-theme');
    if (saved) {
        currentTheme = saved;
        document.body.classList.add(`theme-${saved}`);
    } else {
        document.body.classList.add('theme-dark');
    }
}
loadTheme();

// ─── Load All Components ───
document.addEventListener('DOMContentLoaded', function() {
    const basePath = 'components/';

    // ─── Load Header ───
    fetch(basePath + 'header.html')
        .then(res => res.text())
        .then(html => {
            document.getElementById('tcHeaderPlaceholder').innerHTML = html;
            initHeader();
        })
        .catch(err => console.error('❌ Header load failed:', err));

    // ─── Load Sidebar ───
    fetch(basePath + 'sidebar.html')
        .then(res => res.text())
        .then(html => {
            document.getElementById('tcSidebarPlaceholder').innerHTML = html;
            initSidebar();
        })
        .catch(err => console.error('❌ Sidebar load failed:', err));

    // ─── Load Main Content ───
    fetch(basePath + 'main-content.html')
        .then(res => res.text())
        .then(html => {
            document.getElementById('tcContentPlaceholder').innerHTML = html;
            initMainContent();
        })
        .catch(err => console.error('❌ Main content load failed:', err));

    // ─── Load Footer ───
    fetch(basePath + 'footer.html')
        .then(res => res.text())
        .then(html => {
            document.getElementById('tcFooterPlaceholder').innerHTML = html;
            initFooter();
        })
        .catch(err => console.error('❌ Footer load failed:', err));
});

// ─── Header Initialization ───
function initHeader() {
    // Hamburger toggle
    const hamburger = document.getElementById('tcHamburger');
    const sidebar = document.getElementById('tcSidebar');
    const overlay = document.getElementById('tcSidebarOverlay');

    if (hamburger && sidebar && overlay) {
        hamburger.addEventListener('click', function() {
            this.classList.toggle('active');
            sidebar.classList.toggle('open');
            overlay.classList.toggle('active');
        });
        overlay.addEventListener('click', function() {
            hamburger.classList.remove('active');
            sidebar.classList.remove('open');
            this.classList.remove('active');
        });
    }

    // Search
    const searchInput = document.getElementById('tcSearchInput');
    if (searchInput) {
        searchInput.addEventListener('input', function() {
            console.log('🔍 Searching:', this.value.trim());
        });
    }

    // Avatar click
    const avatar = document.getElementById('tcAvatar');
    if (avatar) {
        avatar.addEventListener('click', () => {
            alert('👤 Profile page coming soon!');
        });
    }

    // Notification click
    const notifBtn = document.getElementById('tcNotifBtn');
    if (notifBtn) {
        notifBtn.addEventListener('click', () => {
            alert('🔔 Notifications coming soon!');
        });
    }

    // Settings click
    const settingsBtn = document.getElementById('tcSettingsBtn');
    if (settingsBtn) {
        settingsBtn.addEventListener('click', () => {
            alert('⚙️ Settings coming soon!');
        });
    }

    // AI button
    const aiBtn = document.getElementById('tcAiBtn');
    if (aiBtn) {
        aiBtn.addEventListener('click', () => {
            alert('🤖 AI Assistant coming soon!');
        });
    }

    console.log('📱 Header initialized');
}

// ─── Sidebar Initialization ───
function initSidebar() {
    // Navigation items
    const navItems = document.querySelectorAll('.tc-nav-item');
    navItems.forEach(item => {
        item.addEventListener('click', function(e) {
            e.preventDefault();
            navItems.forEach(i => i.classList.remove('active'));
            this.classList.add('active');
            const page = this.dataset.page || 'unknown';
            console.log('📍 Navigated to:', page);
            // Close sidebar on mobile
            if (window.innerWidth <= 768) {
                const sidebar = document.getElementById('tcSidebar');
                const overlay = document.getElementById('tcSidebarOverlay');
                const hamburger = document.getElementById('tcHamburger');
                sidebar?.classList.remove('open');
                overlay?.classList.remove('active');
                hamburger?.classList.remove('active');
            }
        });
    });

    // Quick actions
    document.querySelectorAll('.tc-qa-item').forEach(item => {
        item.addEventListener('click', function() {
            const action = this.dataset.action || this.textContent.trim();
            console.log('⚡ Quick action:', action);
            alert(`⚡ "${action}" triggered!`);
        });
    });

    console.log('📋 Sidebar initialized');
}

// ─── Main Content Initialization ───
function initMainContent() {
    // AI Chips
    document.querySelectorAll('.tc-ai-chips .chip').forEach(chip => {
        chip.addEventListener('click', function() {
            const action = this.dataset.action || this.textContent.trim();
            console.log('🧠 AI action:', action);
            alert(`🧠 AI Assistant: "${action}" — Coming soon!`);
        });
    });

    // Chat items
    document.querySelectorAll('.tc-chat-item').forEach(item => {
        item.addEventListener('click', function() {
            const chat = this.dataset.chat || 'unknown';
            console.log('💬 Opening chat:', chat);
            alert(`💬 Chat with "${chat}" — Coming soon!`);
        });
    });

    // View all
    const viewAll = document.querySelector('.tc-section-header .view-all');
    if (viewAll) {
        viewAll.addEventListener('click', function(e) {
            e.preventDefault();
            console.log('📋 View all chats');
            alert('📋 All chats — Coming soon!');
        });
    }

    console.log('📄 Main content initialized');
}

// ─── Footer Initialization ───
function initFooter() {
    // Footer links
    const links = {
        privacy: document.getElementById('tcPrivacyLink'),
        terms: document.getElementById('tcTermsLink'),
        support: document.getElementById('tcSupportLink')
    };

    if (links.privacy) {
        links.privacy.addEventListener('click', function(e) {
            e.preventDefault();
            console.log('🔒 Privacy policy');
            alert('🔒 Privacy Policy — Coming soon!');
        });
    }
    if (links.terms) {
        links.terms.addEventListener('click', function(e) {
            e.preventDefault();
            console.log('📜 Terms of service');
            alert('📜 Terms of Service — Coming soon!');
        });
    }
    if (links.support) {
        links.support.addEventListener('click', function(e) {
            e.preventDefault();
            console.log('🛠️ Support');
            alert('🛠️ Support — Coming soon!');
        });
    }

    console.log('📄 Footer initialized');
}

// ─── Expose theme toggle globally ───
window.toggleTheme = toggleTheme;
window.currentTheme = currentTheme;

// ─── Keyboard shortcut: Ctrl+Shift+T for theme toggle ───
document.addEventListener('keydown', function(e) {
    if (e.ctrlKey && e.shiftKey && e.key === 'T') {
        e.preventDefault();
        toggleTheme();
    }
});

console.log('✅ TCHAT app ready');
console.log('💡 Press Ctrl+Shift+T to toggle theme');
