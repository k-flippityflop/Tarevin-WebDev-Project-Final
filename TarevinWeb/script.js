const menuToggle = document.getElementById('menu-toggle');
const navbar = document.querySelector('.navbar');
const themeToggle = document.getElementById('theme-toggle');
const catToggle = document.getElementById('cat-toggle');

if (menuToggle && navbar) {
    menuToggle.addEventListener('click', () => {
        const isOpen = navbar.classList.toggle('nav-open');
        menuToggle.setAttribute('aria-expanded', String(isOpen));
    });
}

const navLinks = document.querySelectorAll('.site-nav__link');

navLinks.forEach((link) => {
    link.addEventListener('click', () => {
        if (navbar && menuToggle) {
            navbar.classList.remove('nav-open');
            menuToggle.setAttribute('aria-expanded', 'false');
        }
    });
});

const pointer = { x: null, y: null };

window.addEventListener('pointermove', (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
});

window.addEventListener('pointerleave', () => {
    pointer.x = null;
    pointer.y = null;
});

function createScopedHexNet(container, options = {}) {
    if (!container) return;

    const { fadeRight = false, fadeBottom = false, alphaScale = 1 } = options;

    const computedPos = getComputedStyle(container).position;
    if (computedPos === 'static') {
        container.style.position = 'relative';
    }
    if (container !== navbar && getComputedStyle(container).overflow === 'visible') {
        container.style.overflow = 'hidden';
    }

    Array.from(container.children).forEach((child) => {
        if (!child.classList.contains('hex-net-canvas')) {
            if (getComputedStyle(child).position === 'static') {
                child.style.position = 'relative';
            }
            if (!child.style.zIndex) {
                child.style.zIndex = '2';
            }
        }
    });

    const canvas = document.createElement('canvas');
    canvas.className = 'hex-net-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.position = 'absolute';
    canvas.style.inset = '0';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.pointerEvents = 'none';
    canvas.style.zIndex = '1';
    container.prepend(canvas);

    const ctx = canvas.getContext('2d');
    const hexRadius = 14; 
    const influenceRadius = 75;
    let vertices = [];
    let hexagons = [];

    function buildHexGrid() {
        const rect = container.getBoundingClientRect();
        canvas.width = Math.max(1, Math.floor(rect.width));
        canvas.height = Math.max(1, Math.floor(rect.height));

        vertices = [];
        hexagons = [];

        const horizSpacing = Math.sqrt(3) * hexRadius;
        const vertSpacing = 1.5 * hexRadius;
        const cols = Math.ceil(canvas.width / horizSpacing) + 2;
        const rows = Math.ceil(canvas.height / vertSpacing) + 2;

        const vertexMap = new Map();

        function getOrCreateVertex(vx, vy) {
            const key = `${Math.round(vx * 10)}_${Math.round(vy * 10)}`;
            if (vertexMap.has(key)) {
                return vertexMap.get(key);
            }
            const v = {
                baseX: vx,
                baseY: vy,
                x: vx,
                y: vy,
                vx: 0,
                vy: 0
            };
            vertexMap.set(key, v);
            vertices.push(v);
            return v;
        }

        for (let r = -1; r < rows; r++) {
            for (let c = -1; c < cols; c++) {
                const cx = c * horizSpacing + (Math.abs(r) % 2 === 1 ? horizSpacing * 0.5 : 0);
                const cy = r * vertSpacing;

                const corners = [];
                for (let k = 0; k < 6; k++) {
                    const angle = (Math.PI / 180) * (60 * k - 30);
                    const px = cx + hexRadius * Math.cos(angle);
                    const py = cy + hexRadius * Math.sin(angle);
                    corners.push(getOrCreateVertex(px, py));
                }
                hexagons.push(corners);
            }
        }
    }

    buildHexGrid();
    window.addEventListener('resize', buildHexGrid);

    function zoneMultiplier(x, y) {
        let m = alphaScale;
        if (fadeRight && canvas.width > 0) {
            const startFadeX = canvas.width * 0.72;
            const endFadeX = canvas.width * 0.94;
            if (x > startFadeX) {
                const t = Math.max(0, Math.min(1, 1 - (x - startFadeX) / Math.max(1, endFadeX - startFadeX)));
                m *= t;
            }
        }
        if (fadeBottom && canvas.height > 0) {
            const startFadeY = canvas.height * 0.42;
            const endFadeY = canvas.height * 0.72;
            if (y > startFadeY) {
                const t = Math.max(0, Math.min(1, 1 - (y - startFadeY) / Math.max(1, endFadeY - startFadeY)));
                m *= t;
            }
        }
        return m;
    }

    function render() {
        if (document.documentElement.classList.contains('cat')) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            requestAnimationFrame(render);
            return;
        }

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const rect = container.getBoundingClientRect();
        const localPointerX = pointer.x !== null ? pointer.x - rect.left : null;
        const localPointerY = pointer.y !== null ? pointer.y - rect.top : null;

        for (let i = 0; i < vertices.length; i++) {
            const v = vertices[i];

            if (localPointerX !== null && localPointerY !== null) {
                const dx = v.x - localPointerX;
                const dy = v.y - localPointerY;
                const dist = Math.hypot(dx, dy);
                if (dist > 0 && dist < influenceRadius) {
                    const push = ((influenceRadius - dist) / influenceRadius) * 0.45;
                    v.vx += (dx / dist) * push;
                    v.vy += (dy / dist) * push;
                }
            }

            v.vx += (v.baseX - v.x) * 0.06;
            v.vy += (v.baseY - v.y) * 0.06;
            v.vx *= 0.84;
            v.vy *= 0.84;
            v.x += v.vx;
            v.y += v.vy;
        }

        const isDark = document.documentElement.classList.contains('dark');
        const baseLineAlpha = isDark ? 0.075 : 0.09;
        const baseNodeAlpha = isDark ? 0.14 : 0.17;

        ctx.lineWidth = 0.85;
        for (let h = 0; h < hexagons.length; h++) {
            const pts = hexagons[h];
            const midX = (pts[0].x + pts[3].x) * 0.5;
            const midY = (pts[0].y + pts[3].y) * 0.5;
            const mult = zoneMultiplier(midX, midY);
            if (mult <= 0.01) continue;

            ctx.strokeStyle = `rgba(255, 255, 255, ${(baseLineAlpha * mult).toFixed(4)})`;
            ctx.beginPath();
            ctx.moveTo(pts[0].x, pts[0].y);
            for (let k = 1; k < 6; k++) {
                ctx.lineTo(pts[k].x, pts[k].y);
            }
            ctx.closePath();
            ctx.stroke();
        }

        for (let i = 0; i < vertices.length; i++) {
            const v = vertices[i];
            const mult = zoneMultiplier(v.x, v.y);
            if (mult <= 0.01) continue;

            ctx.fillStyle = `rgba(255, 255, 255, ${(baseNodeAlpha * mult).toFixed(4)})`;
            ctx.beginPath();
            ctx.arc(v.x, v.y, 1.1, 0, Math.PI * 2);
            ctx.fill();
        }

        requestAnimationFrame(render);
    }

    render();
}

createScopedHexNet(navbar, { fadeRight: true, alphaScale: 1 });
document.querySelectorAll('.hero, .section--dark, .cta').forEach((el) => {
    createScopedHexNet(el, { alphaScale: 0.9 });
});
createScopedHexNet(document.querySelector('.footer'), { fadeBottom: true, alphaScale: 1 });

const CAT_IMAGES = [
    'images/Claptop.png',
    'images/Cbox.png',
    'images/Cturtle.png'
];

let catLayer = null;
let activeCats = [];
let spawnTimer = null;
let catRafId = null;
const MAX_CATS = 22;

function ensureCatLayer() {
    if (!catLayer) {
        catLayer = document.createElement('div');
        catLayer.className = 'cat-rain-layer';
        catLayer.setAttribute('aria-hidden', 'true');
        document.body.appendChild(catLayer);
    }
    return catLayer;
}

function spawnCat() {
    if (!document.documentElement.classList.contains('cat')) return;
    if (activeCats.length >= MAX_CATS) return;

    const layer = ensureCatLayer();
    const el = document.createElement('div');
    const imgSrc = CAT_IMAGES[Math.floor(Math.random() * CAT_IMAGES.length)];
    const size = 48 + Math.random() * 20;

    el.className = 'cat';
    el.style.width = `${size}px`;
    el.style.height = `${size}px`;
    el.style.backgroundImage = `url('${imgSrc}')`;

    const catObj = {
        el,
        size,
        x: Math.random() * Math.max(100, window.innerWidth - size),
        y: -size - 10,
        vx: (Math.random() - 0.5) * 0.4,
        vy: 0.9 + Math.random() * 0.8,
        rot: (Math.random() - 0.5) * 14,
        vRot: (Math.random() - 0.5) * 0.35
    };

    layer.appendChild(el);
    activeCats.push(catObj);
}

function updateCats() {
    if (!document.documentElement.classList.contains('cat')) {
        catRafId = null;
        return;
    }

    const umbrellaRadius = 115;
    const heightLimit = window.innerHeight + 90;

    for (let i = activeCats.length - 1; i >= 0; i--) {
        const c = activeCats[i];
        const centerX = c.x + c.size / 2;
        const centerY = c.y + c.size / 2;

        if (pointer.x !== null && pointer.y !== null) {
            const dx = centerX - pointer.x;
            const dy = centerY - pointer.y;
            const dist = Math.hypot(dx, dy);

            if (dist > 0 && dist < umbrellaRadius) {
                const strength = (umbrellaRadius - dist) / umbrellaRadius;
                const dirX = dx >= 0 ? 1 : -1;
                c.vx += (dx / dist || dirX) * strength * 0.65;
                if (dy < 25) {
                    c.vy = Math.max(0.35, c.vy - strength * 0.14);
                }
                c.vRot += dirX * strength * 0.18;
            }
        }

        c.vx *= 0.97;
        c.vRot *= 0.96;

        const targetFall = 1.1;
        c.vy += (targetFall - c.vy) * 0.02;

        c.x += c.vx;
        c.y += c.vy;
        c.rot += c.vRot;

        c.el.style.transform = `translate3d(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px, 0) rotate(${c.rot.toFixed(1)}deg)`;

        if (c.y > heightLimit || c.x < -120 || c.x > window.innerWidth + 120) {
            c.el.remove();
            activeCats.splice(i, 1);
        }
    }

    catRafId = requestAnimationFrame(updateCats);
}

function startRainingCats() {
    stopRainingCats();
    ensureCatLayer();
    spawnCat();
    spawnTimer = setInterval(spawnCat, 750);
    catRafId = requestAnimationFrame(updateCats);
}

function stopRainingCats() {
    if (spawnTimer) {
        clearInterval(spawnTimer);
        spawnTimer = null;
    }
    if (catRafId) {
        cancelAnimationFrame(catRafId);
        catRafId = null;
    }
    activeCats.forEach((c) => c.el.remove());
    activeCats = [];
}

if (themeToggle) {
    themeToggle.addEventListener('click', () => {
        const isDark = document.documentElement.classList.toggle('dark');
        themeToggle.setAttribute('aria-pressed', String(isDark));
    });
}

if (catToggle) {
    catToggle.addEventListener('click', () => {
        const isCat = document.documentElement.classList.toggle('cat');
        catToggle.setAttribute('aria-pressed', String(isCat));
        if (isCat) {
            startRainingCats();
        } else {
            stopRainingCats();
        }
    });
}

const form = document.querySelector('.contact-form');

if (form) {
    form.addEventListener('submit', (event) => {
        const nameInput = document.getElementById('name');
        const emailInput = document.getElementById('email');
        const phoneInput = document.getElementById('phone');
        const messageInput = document.getElementById('message');

        const nameError = document.getElementById('name-error');
        const emailError = document.getElementById('email-error');
        const phoneError = document.getElementById('phone-error');
        const messageError = document.getElementById('message-error');

        let valid = true;

        if (nameInput.value.trim() === '') {
            showError(nameInput, nameError, 'Please enter your full name.');
            valid = false;
        } else {
            clearError(nameInput, nameError);
        }

        if (emailInput.value.trim() === '') {
            showError(emailInput, emailError, 'Please enter your email address.');
            valid = false;
        } else if (!isValidEmail(emailInput.value.trim())) {
            showError(emailInput, emailError, 'Please enter a valid email address.');
            valid = false;
        } else {
            clearError(emailInput, emailError);
        }

        if (phoneInput.value.trim() === '') {
            clearError(phoneInput, phoneError);
        } else if (!isValidPhone(phoneInput.value.trim())) {
            showError(phoneInput, phoneError, 'Please enter a valid contact number.');
            valid = false;
        } else {
            clearError(phoneInput, phoneError);
        }

        if (messageInput.value.trim() === '') {
            showError(messageInput, messageError, 'Please enter a message.');
            valid = false;
        } else {
            clearError(messageInput, messageError);
        }

        if (!valid) {
            event.preventDefault();
            return;
        }

        const action = form.getAttribute('action');

        if (action && action.includes('YOUR_FORM_ID')) {
            event.preventDefault();

            const organizationInput = document.getElementById('organization');
            const designationInput = document.getElementById('designation');

            const subject = 'Website enquiry from ' + nameInput.value.trim();
            const body = 'Name: ' + nameInput.value.trim() + '\n' +
                'Organization: ' + (organizationInput ? organizationInput.value.trim() : '') + '\n' +
                'Designation: ' + (designationInput ? designationInput.value.trim() : '') + '\n' +
                'Email: ' + emailInput.value.trim() + '\n' +
                'Contact Number: ' + phoneInput.value.trim() + '\n' +
                '\nMessage:\n' + messageInput.value.trim();

            window.location.href = 'mailto:info.tarevin@gmail.com?subject=' +
                encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
        }
    });
}

function isValidEmail(value) {
    return value.includes('@') && value.includes('.') && value.indexOf('@') < value.lastIndexOf('.');
}

function isValidPhone(value) {
    const allowed = '0123456789+-() ';

    for (let i = 0; i < value.length; i++) {
        if (!allowed.includes(value[i])) {
            return false;
        }
    }

    return value.length >= 7;
}

function showError(input, errorElement, message) {
    input.parentElement.classList.add('invalid');
    errorElement.textContent = message;
}

function clearError(input, errorElement) {
    input.parentElement.classList.remove('invalid');
    errorElement.textContent = '';
}

const articlesGrid = document.getElementById('articles-grid');
const articleReader = document.getElementById('article-reader');
const backToArticlesBtn = document.getElementById('back-to-articles');

if (articlesGrid) {
    let loadedArticles = [];

    function showArticleList() {
        if (articleReader) articleReader.style.display = 'none';
        articlesGrid.style.display = 'grid';
    }

    function openArticle(article) {
        if (!articleReader) return;
        document.getElementById('reader-meta').textContent =
            `${article.category} • ${article.date} • By ${article.author}`;
        document.getElementById('reader-title').textContent = article.title;

        const bodyEl = document.getElementById('reader-body');
        bodyEl.innerHTML = '';
        article.content.forEach((paragraph) => {
            const p = document.createElement('p');
            p.className = 'section__text';
            p.textContent = paragraph;
            bodyEl.appendChild(p);
        });

        articlesGrid.style.display = 'none';
        articleReader.style.display = 'block';
        articleReader.scrollIntoView({ behavior: 'smooth' });
    }

    if (backToArticlesBtn) {
        backToArticlesBtn.addEventListener('click', showArticleList);
    }

fetch('articles.json')
        .then((res) => res.json())
        .then((data) => {
            const articles = Array.isArray(data) ? data : (data.articles || []);
            loadedArticles = articles;
            articlesGrid.innerHTML = '';

            if (!articles.length) {
                articlesGrid.innerHTML = '<p class="section__text">New articles coming soon.</p>';
                return;
            }

            articles.forEach((article) => {
                const paragraphs = Array.isArray(article.content)
                    ? article.content
                    : String(article.content || '').split('\n\n').filter(Boolean);
                article._paragraphs = paragraphs;

                const card = document.createElement('article');
                card.className = 'card';
                card.innerHTML = `
                    <p class="section__eyebrow">${article.category || ''} • ${article.date || ''}</p>
                    <h3 class="card__title">${article.title || ''}</h3>
                    <p class="card__text">${article.summary || ''}</p>
                    <a href="#${article.id || ''}" class="card__more">Read article →</a>
                `;
                card.querySelector('.card__more').addEventListener('click', (e) => {
                    e.preventDefault();
                    openArticle(article);
                });
                articlesGrid.appendChild(card);
            });
        })
        .catch(() => {
            articlesGrid.innerHTML = '<p class="section__text">Unable to load articles right now.</p>';
        });
}