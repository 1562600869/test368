const API_BASE = '/api';

let currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');
let currentPage = 'home';
let auctionTimers = {};

async function apiRequest(url, method = 'GET', data = null) {
    const options = {
        method,
        headers: {
            'Content-Type': 'application/json',
        }
    };
    if (data) {
        options.body = JSON.stringify(data);
    }
    try {
        const response = await fetch(url, options);
        const result = await response.json();
        return result;
    } catch (error) {
        console.error('API请求错误:', error);
        return { error: '网络请求失败' };
    }
}

function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => {
        toast.remove();
    }, 3000);
}

function showModal(content) {
    const modalContainer = document.getElementById('modalContainer');
    modalContainer.innerHTML = `
        <div class="modal-overlay" id="modalOverlay">
            <div class="modal">
                ${content}
            </div>
        </div>
    `;
    document.getElementById('modalOverlay').addEventListener('click', (e) => {
        if (e.target.id === 'modalOverlay') {
            closeModal();
        }
    });
}

function closeModal() {
    document.getElementById('modalContainer').innerHTML = '';
}

function formatTime(timestamp) {
    if (!timestamp) return '';
    const date = new Date(timestamp * 1000);
    return date.toLocaleString('zh-CN');
}

function formatDate(dateStr) {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleDateString('zh-CN');
}

function getPricingModeText(mode) {
    const modes = {
        'fixed': '固定价',
        'auction': '拍卖',
        'free': '免费'
    };
    return modes[mode] || mode;
}

function getEmojiForArtwork(index) {
    const emojis = ['🎨', '🖼️', '🎭', '🎪', '🎡', '🎢', '🎠', '🏰', '🌅', '🌄', '🌉', '🏝️', '🏔️', '🗻', '🏕️'];
    return emojis[index % emojis.length];
}

function updateAuthUI() {
    const authArea = document.getElementById('authArea');
    const userMenu = document.getElementById('userMenu');
    const userInfo = document.getElementById('userInfo');
    
    if (currentUser) {
        authArea.style.display = 'none';
        userMenu.style.display = 'flex';
        userInfo.textContent = `👤 ${currentUser.username}`;
    } else {
        authArea.style.display = 'flex';
        userMenu.style.display = 'none';
    }
}

function showLoginModal() {
    showModal(`
        <div class="modal-header">
            <h2 class="modal-title">登录</h2>
            <button class="modal-close" onclick="closeModal()">×</button>
        </div>
        <div class="modal-body">
            <form id="loginForm">
                <div class="form-group">
                    <label class="form-label">用户名</label>
                    <input type="text" class="form-input" id="loginUsername" required>
                </div>
                <div class="form-group">
                    <label class="form-label">密码</label>
                    <input type="password" class="form-input" id="loginPassword" required>
                </div>
                <div class="form-actions">
                    <button type="button" class="btn btn-outline" onclick="closeModal()">取消</button>
                    <button type="submit" class="btn btn-purple">登录</button>
                </div>
            </form>
        </div>
    `);
    
    document.getElementById('loginForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('loginUsername').value;
        const password = document.getElementById('loginPassword').value;
        
        const result = await apiRequest(`${API_BASE}/login`, 'POST', { username, password });
        if (result.error) {
            showToast(result.error, 'error');
        } else {
            currentUser = result.user;
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            updateAuthUI();
            closeModal();
            showToast('登录成功');
            renderPage(currentPage);
        }
    });
}

function showRegisterModal() {
    showModal(`
        <div class="modal-header">
            <h2 class="modal-title">注册</h2>
            <button class="modal-close" onclick="closeModal()">×</button>
        </div>
        <div class="modal-body">
            <form id="registerForm">
                <div class="form-group">
                    <label class="form-label">用户名</label>
                    <input type="text" class="form-input" id="registerUsername" required>
                </div>
                <div class="form-group">
                    <label class="form-label">密码</label>
                    <input type="password" class="form-input" id="registerPassword" required>
                </div>
                <div class="form-group">
                    <label class="form-label">角色</label>
                    <select class="form-select" id="registerRole">
                        <option value="user">普通用户</option>
                        <option value="artist">艺术家</option>
                        <option value="curator">策展人</option>
                    </select>
                </div>
                <div class="form-group">
                    <label class="form-label">个人简介</label>
                    <textarea class="form-textarea" id="registerBio" placeholder="介绍一下自己..."></textarea>
                </div>
                <div class="form-group">
                    <label class="form-label">艺术风格（艺术家可选）</label>
                    <input type="text" class="form-input" id="registerStyle" placeholder="如：抽象派、印象派...">
                </div>
                <div class="form-actions">
                    <button type="button" class="btn btn-outline" onclick="closeModal()">取消</button>
                    <button type="submit" class="btn btn-purple">注册</button>
                </div>
            </form>
        </div>
    `);
    
    document.getElementById('registerForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const userData = {
            username: document.getElementById('registerUsername').value,
            password: document.getElementById('registerPassword').value,
            role: document.getElementById('registerRole').value,
            bio: document.getElementById('registerBio').value,
            style: document.getElementById('registerStyle').value
        };
        
        const result = await apiRequest(`${API_BASE}/register`, 'POST', userData);
        if (result.error) {
            showToast(result.error, 'error');
        } else {
            currentUser = result.user;
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            updateAuthUI();
            closeModal();
            showToast('注册成功');
            renderPage(currentPage);
        }
    });
}

function logout() {
    currentUser = null;
    localStorage.removeItem('currentUser');
    updateAuthUI();
    showToast('已退出登录');
    renderPage('home');
}

async function renderHomePage() {
    const [artworks, auctions, exhibitions] = await Promise.all([
        apiRequest(`${API_BASE}/artworks`),
        apiRequest(`${API_BASE}/auctions`),
        apiRequest(`${API_BASE}/exhibitions`)
    ]);
    
    const recentArtworks = artworks.slice(-6).reverse();
    const activeAuctions = auctions.filter(a => a.status === 'active').slice(0, 4);
    const recentExhibitions = exhibitions.slice(-3).reverse();
    
    let recommendationsHtml = '';
    if (currentUser) {
        const recommendations = await apiRequest(`${API_BASE}/recommendations?user_id=${currentUser.id}`);
        if (recommendations.length > 0) {
            recommendationsHtml = `
                <section style="margin-top: 3rem;">
                    <h2 class="section-title">✨ 为你推荐</h2>
                    <div class="artworks-grid">
                        ${recommendations.slice(0, 4).map((aw, i) => renderArtworkCard(aw, i)).join('')}
                    </div>
                </section>
            `;
        }
    }
    
    return `
        <div class="hero">
            <h1>数字艺术拍卖与展览平台</h1>
            <p>发现、收藏、交易独一无二的数字艺术品</p>
            <div class="hero-buttons">
                ${!currentUser ? '<button class="btn btn-primary" onclick="showRegisterModal()">立即加入</button>' : ''}
                <button class="btn btn-outline" style="background: rgba(255,255,255,0.2); border-color: white;" onclick="navigateTo('artworks')">浏览作品</button>
            </div>
        </div>
        
        <section>
            <h2 class="section-title">🖼️ 最新作品</h2>
            <div class="artworks-grid">
                ${recentArtworks.length > 0 ? recentArtworks.map((aw, i) => renderArtworkCard(aw, i)).join('') : '<div class="empty-state"><div class="empty-state-icon">🎨</div><div class="empty-state-text">暂无作品</div></div>'}
            </div>
        </section>
        
        ${activeAuctions.length > 0 ? `
        <section style="margin-top: 3rem;">
            <h2 class="section-title">🔥 热门拍卖</h2>
            <div class="auctions-grid">
                ${activeAuctions.map(a => renderAuctionCard(a)).join('')}
            </div>
        </section>
        ` : ''}
        
        ${recentExhibitions.length > 0 ? `
        <section style="margin-top: 3rem;">
            <h2 class="section-title">🏛️ 精选展览</h2>
            <div class="exhibitions-grid">
                ${recentExhibitions.map(e => renderExhibitionCard(e)).join('')}
            </div>
        </section>
        ` : ''}
        
        ${recommendationsHtml}
    `;
}

function renderArtworkCard(artwork, index = 0) {
    const imageContent = artwork.image_url 
        ? `<img src="${artwork.image_url}" alt="${artwork.title}">`
        : getEmojiForArtwork(index);
    
    return `
        <div class="artwork-card" onclick="navigateTo('artwork-detail', '${artwork.id}')">
            <div class="artwork-image">${imageContent}</div>
            <div class="artwork-info">
                <h3 class="artwork-title">${artwork.title}</h3>
                <p class="artwork-artist">👤 ${artwork.artist_name || '未知艺术家'}</p>
                <div class="artwork-tags">
                    ${(artwork.tags || []).slice(0, 3).map(tag => `<span class="tag">${tag}</span>`).join('')}
                </div>
                <div class="artwork-footer">
                    <span class="price">${artwork.pricing_mode === 'free' ? '免费' : '¥' + artwork.price}</span>
                    <span class="pricing-mode ${artwork.pricing_mode}">${getPricingModeText(artwork.pricing_mode)}</span>
                </div>
            </div>
        </div>
    `;
}

function renderAuctionCard(auction) {
    const artwork = auction.artwork || {};
    const imageContent = artwork.image_url 
        ? `<img src="${artwork.image_url}" alt="${artwork.title}">`
        : '🎨';
    
    const timeLeft = getAuctionTimeLeft(auction.end_time);
    
    return `
        <div class="auction-card" onclick="navigateTo('auction-detail', '${auction.id}')">
            <div class="auction-artwork">${imageContent}</div>
            <div class="auction-info">
                <h3 class="auction-title">${artwork.title || '未知作品'}</h3>
                <div class="auction-timer" id="timer-${auction.id}">${timeLeft}</div>
                <div class="auction-prices">
                    <div>
                        <div class="auction-price-label">当前出价</div>
                        <div class="auction-price-value">¥${auction.current_price}</div>
                    </div>
                    <div style="text-align: right;">
                        <div class="auction-price-label">起拍价</div>
                        <div style="color: #666;">¥${auction.start_price}</div>
                    </div>
                </div>
                <div style="text-align: right; font-size: 0.85rem; color: #666;">
                    ${auction.bids.length} 次出价
                </div>
            </div>
        </div>
    `;
}

function getAuctionTimeLeft(endTime) {
    const now = Math.floor(Date.now() / 1000);
    const diff = endTime - now;
    if (diff <= 0) return '已结束';
    const days = Math.floor(diff / 86400);
    const hours = Math.floor((diff % 86400) / 3600);
    const minutes = Math.floor((diff % 3600) / 60);
    const seconds = diff % 60;
    if (days > 0) return `${days}天 ${hours}小时`;
    if (hours > 0) return `${hours}小时 ${minutes}分钟`;
    return `${minutes}分 ${seconds}秒`;
}

function renderExhibitionCard(exhibition) {
    return `
        <div class="exhibition-card" onclick="navigateTo('exhibition-detail', '${exhibition.id}')">
            <div class="exhibition-header">
                <h3 class="exhibition-title">${exhibition.title}</h3>
                <p class="exhibition-curator">策展人: ${exhibition.curator_name}</p>
                <p class="exhibition-dates">📅 ${formatDate(exhibition.start_date)} - ${formatDate(exhibition.end_date)}</p>
            </div>
            <div class="exhibition-body">
                <p class="exhibition-statement">${exhibition.curator_statement.substring(0, 100)}${exhibition.curator_statement.length > 100 ? '...' : ''}</p>
                <div class="exhibition-artworks-preview">
                    ${(exhibition.artworks_detail || []).slice(0, 5).map((aw, i) => `
                        <div class="exhibition-artwork-thumb">
                            ${aw.image_url ? `<img src="${aw.image_url}" alt="${aw.title}">` : getEmojiForArtwork(i)}
                        </div>
                    `).join('')}
                    ${exhibition.artwork_ids.length > 5 ? `<div class="exhibition-artwork-thumb" style="background: #f0f0f0; color: #666;">+${exhibition.artwork_ids.length - 5}</div>` : ''}
                </div>
            </div>
        </div>
    `;
}

async function renderArtworksPage() {
    const artworks = await apiRequest(`${API_BASE}/artworks`);
    
    return `
        <div class="page-header">
            <h1 class="page-title">艺术作品</h1>
            <p class="page-subtitle">探索来自全球艺术家的数字艺术品</p>
        </div>
        <div class="artworks-grid">
            ${artworks.length > 0 ? artworks.map((aw, i) => renderArtworkCard(aw, i)).join('') : '<div class="empty-state"><div class="empty-state-icon">🎨</div><div class="empty-state-text">暂无作品</div></div>'}
        </div>
    `;
}

async function renderArtistsPage() {
    const users = await apiRequest(`${API_BASE}/users`);
    const artists = users.filter(u => u.role === 'artist');
    
    return `
        <div class="page-header">
            <h1 class="page-title">艺术家</h1>
            <p class="page-subtitle">发现优秀的数字艺术家</p>
        </div>
        <div class="artists-grid">
            ${artists.length > 0 ? artists.map(a => renderArtistCard(a)).join('') : '<div class="empty-state"><div class="empty-state-icon">👨‍🎨</div><div class="empty-state-text">暂无艺术家</div></div>'}
        </div>
    `;
}

function renderArtistCard(artist) {
    return `
        <div class="artist-card" onclick="navigateTo('artist-profile', '${artist.id}')">
            <div class="artist-avatar">${artist.username.charAt(0).toUpperCase()}</div>
            <h3 class="artist-name">${artist.username}</h3>
            <p class="artist-style">${artist.style || '未设置风格'}</p>
            <p style="color: #666; font-size: 0.85rem; margin-bottom: 1rem;">${(artist.bio || '').substring(0, 50)}${artist.bio && artist.bio.length > 50 ? '...' : ''}</p>
            <div class="artist-stats">
                <div>🎨 作品<br><strong>${artist.artwork_count || 0}</strong></div>
                <div>❤️ 粉丝<br><strong>${artist.follower_count || 0}</strong></div>
            </div>
        </div>
    `;
}

async function renderExhibitionsPage() {
    const exhibitions = await apiRequest(`${API_BASE}/exhibitions`);
    
    return `
        <div class="page-header">
            <h1 class="page-title">线上展览</h1>
            <p class="page-subtitle">探索精心策划的数字艺术展览</p>
        </div>
        <div class="exhibitions-grid">
            ${exhibitions.length > 0 ? exhibitions.map(e => renderExhibitionCard(e)).join('') : '<div class="empty-state"><div class="empty-state-icon">🏛️</div><div class="empty-state-text">暂无展览</div></div>'}
        </div>
    `;
}

async function renderAuctionsPage() {
    const auctions = await apiRequest(`${API_BASE}/auctions`);
    const activeAuctions = auctions.filter(a => a.status === 'active');
    const endedAuctions = auctions.filter(a => a.status === 'ended');
    
    return `
        <div class="page-header">
            <h1 class="page-title">拍卖中心</h1>
            <p class="page-subtitle">参与竞拍，收藏心仪的数字艺术品</p>
        </div>
        
        <h2 class="section-title">🔥 进行中</h2>
        <div class="auctions-grid">
            ${activeAuctions.length > 0 ? activeAuctions.map(a => renderAuctionCard(a)).join('') : '<div class="empty-state"><div class="empty-state-icon">🔨</div><div class="empty-state-text">暂无进行中的拍卖</div></div>'}
        </div>
        
        ${endedAuctions.length > 0 ? `
        <h2 class="section-title" style="margin-top: 3rem;">📜 已结束</h2>
        <div class="auctions-grid">
            ${endedAuctions.map(a => renderAuctionCard(a)).join('')}
        </div>
        ` : ''}
    `;
}

async function renderArtworkDetailPage(artworkId) {
    const artwork = await apiRequest(`${API_BASE}/artworks/detail?id=${artworkId}`);
    if (artwork.error) {
        return `<div class="empty-state"><div class="empty-state-icon">❌</div><div class="empty-state-text">作品不存在</div></div>`;
    }
    
    const imageContent = artwork.image_url 
        ? `<img src="${artwork.image_url}" alt="${artwork.title}">`
        : '🎨';
    
    let actionButtons = '';
    if (currentUser) {
        if (artwork.status === 'available') {
            if (artwork.pricing_mode === 'fixed') {
                actionButtons = `<button class="btn btn-purple" onclick="purchaseArtwork('${artwork.id}')">立即购买 ¥${artwork.price}</button>`;
            } else if (artwork.pricing_mode === 'auction') {
                actionButtons = `<button class="btn btn-purple" onclick="navigateTo('auctions')">前往拍卖</button>`;
            } else if (artwork.pricing_mode === 'free') {
                actionButtons = `<button class="btn btn-purple" onclick="purchaseArtwork('${artwork.id}')">免费获取</button>`;
            }
        } else {
            actionButtons = `<button class="btn btn-outline" style="background: #999; border-color: #999;" disabled>已售出</button>`;
        }
        actionButtons += `
            <button class="btn btn-outline" style="color: #667eea; border-color: #667eea;" onclick="toggleCollection('${artwork.id}')">❤️ 收藏</button>
        `;
    } else {
        actionButtons = `<button class="btn btn-purple" onclick="showLoginModal()">登录后可购买</button>`;
    }
    
    return `
        <button class="btn btn-outline" style="color: #666; border-color: #ddd; margin-bottom: 1rem;" onclick="navigateTo('artworks')">← 返回列表</button>
        <div class="detail-container">
            <div class="detail-image">${imageContent}</div>
            <div class="detail-info">
                <h1 class="detail-title">${artwork.title}</h1>
                <p class="detail-artist" onclick="navigateTo('artist-profile', '${artwork.artist_id}')">👤 ${artwork.artist_name} →</p>
                <p class="detail-description">${artwork.description || '暂无描述'}</p>
                <div class="artwork-tags" style="margin-bottom: 1.5rem;">
                    ${(artwork.tags || []).map(tag => `<span class="tag">${tag}</span>`).join('')}
                </div>
                <div class="detail-meta">
                    <div class="meta-item">
                        <div class="meta-label">定价模式</div>
                        <div class="meta-value"><span class="pricing-mode ${artwork.pricing_mode}">${getPricingModeText(artwork.pricing_mode)}</span></div>
                    </div>
                    <div class="meta-item">
                        <div class="meta-label">价格</div>
                        <div class="meta-value" style="color: #e74c3c;">${artwork.pricing_mode === 'free' ? '免费' : '¥' + artwork.price}</div>
                    </div>
                    <div class="meta-item">
                        <div class="meta-label">创作日期</div>
                        <div class="meta-value">${formatDate(artwork.creation_date) || '未知'}</div>
                    </div>
                    <div class="meta-item">
                        <div class="meta-label">状态</div>
                        <div class="meta-value">${artwork.status === 'available' ? '可购买' : '已售出'}</div>
                    </div>
                </div>
                <div class="detail-actions">
                    ${actionButtons}
                </div>
            </div>
        </div>
    `;
}

async function renderArtistProfilePage(artistId) {
    const [artist, artworks, followers] = await Promise.all([
        apiRequest(`${API_BASE}/users/profile?user_id=${artistId}`),
        apiRequest(`${API_BASE}/artworks/by_artist?artist_id=${artistId}`),
        apiRequest(`${API_BASE}/followers?artist_id=${artistId}`)
    ]);
    
    if (artist.error) {
        return `<div class="empty-state"><div class="empty-state-icon">❌</div><div class="empty-state-text">用户不存在</div></div>`;
    }
    
    let isFollowing = false;
    let showFollowButton = true;
    if (currentUser) {
        const follows = await apiRequest(`${API_BASE}/follows?user_id=${currentUser.id}`);
        isFollowing = follows.some(f => f.artist_id === artistId);
        showFollowButton = currentUser.id !== artistId;
    }
    
    let fansHtml = '';
    if (currentUser && currentUser.id === artistId && currentUser.role === 'artist') {
        const fans = await apiRequest(`${API_BASE}/collections/fans?artist_id=${artistId}`);
        fansHtml = `
            <section style="margin-top: 2rem;">
                <h2 class="section-title">❤️ 收藏我的作品的用户 (${fans.length})</h2>
                <div class="fans-list">
                    ${fans.length > 0 ? fans.map(f => `
                        <div class="fan-item">
                            <div class="fan-avatar">${(f.user_name || 'U').charAt(0).toUpperCase()}</div>
                            <div class="fan-info">
                                <div class="fan-name">${f.user_name}</div>
                                <div class="fan-artwork">收藏了作品: ${f.artwork_title}</div>
                            </div>
                        </div>
                    `).join('') : '<div class="empty-state" style="padding: 2rem;"><div class="empty-state-icon">❤️</div><div class="empty-state-text">暂无粉丝</div></div>'}
                </div>
            </section>
        `;
    }
    
    return `
        <button class="btn btn-outline" style="color: #666; border-color: #ddd; margin-bottom: 1rem;" onclick="navigateTo('artists')">← 返回列表</button>
        <div class="profile-header">
            <div class="profile-avatar">${artist.username.charAt(0).toUpperCase()}</div>
            <div class="profile-info">
                <h1 class="profile-name">${artist.username}</h1>
                <span class="profile-role">${artist.role === 'artist' ? '🎨 艺术家' : artist.role === 'curator' ? '🏛️ 策展人' : '👤 用户'}</span>
                ${artist.style ? `<p style="margin-top: 0.5rem; color: #667eea;">艺术风格: ${artist.style}</p>` : ''}
                <p class="profile-bio">${artist.bio || '暂无简介'}</p>
            </div>
            ${showFollowButton && currentUser ? `
                <button class="btn ${isFollowing ? 'btn-outline' : 'btn-purple'}" onclick="toggleFollow('${artistId}')">
                    ${isFollowing ? '取消关注' : '关注'}
                </button>
            ` : ''}
        </div>
        
        <div class="tabs">
            <div class="tab active">作品 (${artworks.length})</div>
            <div class="tab">粉丝 (${followers.length})</div>
        </div>
        
        <div class="artworks-grid">
            ${artworks.length > 0 ? artworks.map((aw, i) => renderArtworkCard(aw, i)).join('') : '<div class="empty-state"><div class="empty-state-icon">🎨</div><div class="empty-state-text">暂无作品</div></div>'}
        </div>
        
        ${fansHtml}
    `;
}

async function renderAuctionDetailPage(auctionId) {
    const auctions = await apiRequest(`${API_BASE}/auctions`);
    const auction = auctions.find(a => a.id === auctionId);
    
    if (!auction) {
        return `<div class="empty-state"><div class="empty-state-icon">❌</div><div class="empty-state-text">拍卖不存在</div></div>`;
    }
    
    const artwork = auction.artwork || {};
    const imageContent = artwork.image_url 
        ? `<img src="${artwork.image_url}" alt="${artwork.title}">`
        : '🎨';
    
    const bidsHtml = auction.bids.slice().reverse().map((bid, index) => `
        <div class="bid-item ${index === 0 ? 'highest' : ''}">
            <span>${bid.user_name || '未知用户'}</span>
            <span>¥${bid.amount}</span>
        </div>
    `).join('');
    
    const minBid = auction.current_price + auction.min_increment;
    const isActive = auction.status === 'active' && Math.floor(Date.now() / 1000) < auction.end_time;
    
    return `
        <button class="btn btn-outline" style="color: #666; border-color: #ddd; margin-bottom: 1rem;" onclick="navigateTo('auctions')">← 返回列表</button>
        <div class="detail-container">
            <div class="detail-image">${imageContent}</div>
            <div class="detail-info">
                <h1 class="detail-title">${artwork.title || '未知作品'}</h1>
                <p class="detail-artist" onclick="navigateTo('artist-profile', '${artwork.artist_id}')">👤 ${artwork.artist_name || '未知艺术家'} →</p>
                <p class="detail-description">${artwork.description || '暂无描述'}</p>
                
                <div class="auction-timer" id="timer-${auction.id}" style="margin: 1.5rem 0;">
                    ${getAuctionTimeLeft(auction.end_time)}
                </div>
                
                <div class="detail-meta">
                    <div class="meta-item">
                        <div class="meta-label">当前出价</div>
                        <div class="meta-value" style="color: #e74c3c; font-size: 1.5rem;">¥${auction.current_price}</div>
                    </div>
                    <div class="meta-item">
                        <div class="meta-label">起拍价</div>
                        <div class="meta-value">¥${auction.start_price}</div>
                    </div>
                    <div class="meta-item">
                        <div class="meta-label">最低加价</div>
                        <div class="meta-value">¥${auction.min_increment}</div>
                    </div>
                    <div class="meta-item">
                        <div class="meta-label">出价次数</div>
                        <div class="meta-value">${auction.bids.length} 次</div>
                    </div>
                </div>
                
                ${isActive && currentUser ? `
                    <div class="bid-input-group">
                        <input type="number" class="bid-input" id="bidAmount" placeholder="最低 ¥${minBid}" min="${minBid}" step="${auction.min_increment}">
                        <button class="btn btn-purple" onclick="placeBid('${auction.id}')">出价</button>
                    </div>
                ` : isActive ? `
                    <button class="btn btn-purple" onclick="showLoginModal()">登录后出价</button>
                ` : `
                    <button class="btn btn-outline" style="background: #999; border-color: #999;" disabled>拍卖已结束</button>
                `}
                
                <div class="bid-history">
                    <h4 style="margin-bottom: 0.5rem;">出价记录</h4>
                    ${bidsHtml || '<p style="color: #999; text-align: center; padding: 1rem;">暂无出价</p>'}
                </div>
            </div>
        </div>
    `;
}

async function renderExhibitionDetailPage(exhibitionId) {
    const exhibitions = await apiRequest(`${API_BASE}/exhibitions`);
    const exhibition = exhibitions.find(e => e.id === exhibitionId);
    
    if (!exhibition) {
        return `<div class="empty-state"><div class="empty-state-icon">❌</div><div class="empty-state-text">展览不存在</div></div>`;
    }
    
    return `
        <button class="btn btn-outline" style="color: #666; border-color: #ddd; margin-bottom: 1rem;" onclick="navigateTo('exhibitions')">← 返回列表</button>
        <div class="exhibition-card" style="max-width: none;">
            <div class="exhibition-header">
                <h2 class="exhibition-title">${exhibition.title}</h2>
                <p class="exhibition-curator">策展人: ${exhibition.curator_name}</p>
                <p class="exhibition-dates">📅 ${formatDate(exhibition.start_date)} - ${formatDate(exhibition.end_date)}</p>
            </div>
            <div class="exhibition-body">
                <h3 style="margin-bottom: 1rem;">策展词</h3>
                <p class="exhibition-statement" style="margin-bottom: 2rem;">${exhibition.curator_statement}</p>
                <h3 style="margin-bottom: 1rem;">展览作品 (${exhibition.artworks_detail.length})</h3>
                <div class="artworks-grid">
                    ${(exhibition.artworks_detail || []).map((aw, i) => renderArtworkCard(aw, i)).join('')}
                </div>
            </div>
        </div>
    `;
}

async function renderProfilePage() {
    if (!currentUser) {
        showLoginModal();
        return navigateTo('home');
    }
    
    const [artworks, follows, collections] = await Promise.all([
        apiRequest(`${API_BASE}/artworks/by_artist?artist_id=${currentUser.id}`),
        apiRequest(`${API_BASE}/follows?user_id=${currentUser.id}`),
        apiRequest(`${API_BASE}/collections?user_id=${currentUser.id}`)
    ]);
    
    return `
        <div class="page-header">
            <h1 class="page-title">个人中心</h1>
        </div>
        
        <div class="profile-header">
            <div class="profile-avatar">${currentUser.username.charAt(0).toUpperCase()}</div>
            <div class="profile-info">
                <h1 class="profile-name">${currentUser.username}</h1>
                <span class="profile-role">${currentUser.role === 'artist' ? '🎨 艺术家' : currentUser.role === 'curator' ? '🏛️ 策展人' : '👤 用户'}</span>
                ${currentUser.style ? `<p style="margin-top: 0.5rem; color: #667eea;">艺术风格: ${currentUser.style}</p>` : ''}
                <p class="profile-bio">${currentUser.bio || '暂无简介'}</p>
            </div>
            <button class="btn btn-outline" style="color: #667eea; border-color: #667eea;" onclick="showEditProfileModal()">编辑资料</button>
        </div>
        
        <div class="tabs">
            <div class="tab active">我的作品 (${artworks.length})</div>
            <div class="tab">关注艺术家 (${follows.length})</div>
            <div class="tab">收藏作品 (${collections.length})</div>
        </div>
        
        <div class="artworks-grid">
            ${artworks.length > 0 ? artworks.map((aw, i) => renderArtworkCard(aw, i)).join('') : '<div class="empty-state"><div class="empty-state-icon">🎨</div><div class="empty-state-text">暂无作品</div></div>'}
        </div>
    `;
}

async function renderMyCollectionsPage() {
    if (!currentUser) {
        showLoginModal();
        return navigateTo('home');
    }
    
    const collections = await apiRequest(`${API_BASE}/collections?user_id=${currentUser.id}`);
    
    return `
        <div class="page-header">
            <h1 class="page-title">我的收藏</h1>
            <p class="page-subtitle">你收藏的所有艺术品</p>
        </div>
        <div class="collections-grid">
            ${collections.length > 0 ? collections.map((c, i) => {
                const aw = c.artwork || {};
                const imageContent = aw.image_url 
                    ? `<img src="${aw.image_url}" alt="${aw.title}">`
                    : getEmojiForArtwork(i);
                return `
                    <div class="collection-card">
                        <button class="remove-btn" onclick="removeFromCollection('${aw.id}')">×</button>
                        <div class="artwork-image" onclick="navigateTo('artwork-detail', '${aw.id}')">${imageContent}</div>
                        <div class="artwork-info">
                            <h3 class="artwork-title">${aw.title}</h3>
                            <p class="artwork-artist">👤 ${aw.artist_name || '未知艺术家'}</p>
                            <div class="artwork-footer">
                                <span class="price">${aw.pricing_mode === 'free' ? '免费' : '¥' + aw.price}</span>
                                <span class="pricing-mode ${aw.pricing_mode}">${getPricingModeText(aw.pricing_mode)}</span>
                            </div>
                        </div>
                    </div>
                `;
            }).join('') : '<div class="empty-state"><div class="empty-state-icon">❤️</div><div class="empty-state-text">暂无收藏</div></div>'}
        </div>
    `;
}

async function renderMyCertificatesPage() {
    if (!currentUser) {
        showLoginModal();
        return navigateTo('home');
    }
    
    const certificates = await apiRequest(`${API_BASE}/certificates?user_id=${currentUser.id}`);
    
    return `
        <div class="page-header">
            <h1 class="page-title">我的证书</h1>
            <p class="page-subtitle">你购买的数字艺术品所有权证书</p>
        </div>
        <div class="certificates-grid">
            ${certificates.length > 0 ? certificates.map(c => `
                <div class="certificate-card" onclick="window.open('/api/certificate?id=${c.id}', '_blank')">
                    <div class="certificate-id">证书编号: ${c.id}</div>
                    <h3 class="certificate-title">${c.artwork_title}</h3>
                    <p class="certificate-artist">艺术家: ${c.artist_name}</p>
                    <div class="certificate-price">¥${c.price}</div>
                    <p style="margin-top: 1rem; font-size: 0.85rem; opacity: 0.8;">📅 ${formatTime(c.purchase_date)}</p>
                </div>
            `).join('') : '<div class="empty-state"><div class="empty-state-icon">📜</div><div class="empty-state-text">暂无证书</div></div>'}
        </div>
    `;
}

async function renderCreateArtworkPage() {
    if (!currentUser) {
        showLoginModal();
        return navigateTo('home');
    }
    
    return `
        <div class="page-header">
            <h1 class="page-title">上传作品</h1>
        </div>
        <div style="max-width: 600px; margin: 0 auto; background: white; padding: 2rem; border-radius: 16px; box-shadow: 0 2px 10px rgba(0,0,0,0.08);">
            <form id="createArtworkForm">
                <div class="form-group">
                    <label class="form-label">作品标题 *</label>
                    <input type="text" class="form-input" id="artworkTitle" required>
                </div>
                <div class="form-group">
                    <label class="form-label">作品描述</label>
                    <textarea class="form-textarea" id="artworkDescription" placeholder="介绍一下你的作品..."></textarea>
                </div>
                <div class="form-group">
                    <label class="form-label">风格标签（用逗号分隔）</label>
                    <input type="text" class="form-input" id="artworkTags" placeholder="如：抽象派, 现代艺术, 数字绘画">
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label">创作日期</label>
                        <input type="date" class="form-input" id="artworkCreationDate">
                    </div>
                    <div class="form-group">
                        <label class="form-label">作品图片URL</label>
                        <input type="url" class="form-input" id="artworkImageUrl" placeholder="https://...">
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label">定价模式 *</label>
                        <select class="form-select" id="artworkPricingMode" required>
                            <option value="fixed">固定价</option>
                            <option value="auction">拍卖</option>
                            <option value="free">免费</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label class="form-label">价格（¥）</label>
                        <input type="number" class="form-input" id="artworkPrice" min="0" step="0.01">
                    </div>
                </div>
                <div class="form-actions">
                    <button type="button" class="btn btn-outline" style="color: #666; border-color: #ddd;" onclick="navigateTo('profile')">取消</button>
                    <button type="submit" class="btn btn-purple">上传作品</button>
                </div>
            </form>
        </div>
    `;
}

async function renderCreateExhibitionPage() {
    if (!currentUser) {
        showLoginModal();
        return navigateTo('home');
    }
    
    const artworks = await apiRequest(`${API_BASE}/artworks`);
    
    return `
        <div class="page-header">
            <h1 class="page-title">创建展览</h1>
        </div>
        <div style="max-width: 700px; margin: 0 auto; background: white; padding: 2rem; border-radius: 16px; box-shadow: 0 2px 10px rgba(0,0,0,0.08);">
            <form id="createExhibitionForm">
                <div class="form-group">
                    <label class="form-label">展览主题 *</label>
                    <input type="text" class="form-input" id="exhibitionTitle" required>
                </div>
                <div class="form-group">
                    <label class="form-label">策展词 *</label>
                    <textarea class="form-textarea" id="exhibitionStatement" required placeholder="介绍一下这个展览的理念..."></textarea>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label class="form-label">开始日期 *</label>
                        <input type="date" class="form-input" id="exhibitionStartDate" required>
                    </div>
                    <div class="form-group">
                        <label class="form-label">结束日期 *</label>
                        <input type="date" class="form-input" id="exhibitionEndDate" required>
                    </div>
                </div>
                <div class="form-group">
                    <label class="form-label">选入作品 *</label>
                    <div class="checkbox-group">
                        ${artworks.length > 0 ? artworks.map(aw => `
                            <label class="checkbox-item">
                                <input type="checkbox" name="artworkIds" value="${aw.id}">
                                <span>${aw.title} - ${aw.artist_name}</span>
                            </label>
                        `).join('') : '<p style="color: #999; text-align: center; padding: 1rem;">暂无作品可选</p>'}
                    </div>
                </div>
                <div class="form-actions">
                    <button type="button" class="btn btn-outline" style="color: #666; border-color: #ddd;" onclick="navigateTo('profile')">取消</button>
                    <button type="submit" class="btn btn-purple">创建展览</button>
                </div>
            </form>
        </div>
    `;
}

function showEditProfileModal() {
    showModal(`
        <div class="modal-header">
            <h2 class="modal-title">编辑资料</h2>
            <button class="modal-close" onclick="closeModal()">×</button>
        </div>
        <div class="modal-body">
            <form id="editProfileForm">
                <div class="form-group">
                    <label class="form-label">个人简介</label>
                    <textarea class="form-textarea" id="editBio" placeholder="介绍一下自己...">${currentUser.bio || ''}</textarea>
                </div>
                <div class="form-group">
                    <label class="form-label">艺术风格</label>
                    <input type="text" class="form-input" id="editStyle" value="${currentUser.style || ''}" placeholder="如：抽象派、印象派...">
                </div>
                <div class="form-actions">
                    <button type="button" class="btn btn-outline" onclick="closeModal()">取消</button>
                    <button type="submit" class="btn btn-purple">保存</button>
                </div>
            </form>
        </div>
    `);
    
    document.getElementById('editProfileForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const result = await apiRequest(`${API_BASE}/users/update`, 'POST', {
            user_id: currentUser.id,
            bio: document.getElementById('editBio').value,
            style: document.getElementById('editStyle').value
        });
        if (result.error) {
            showToast(result.error, 'error');
        } else {
            currentUser = result.user;
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            closeModal();
            showToast('更新成功');
            renderPage(currentPage);
        }
    });
}

async function purchaseArtwork(artworkId) {
    if (!currentUser) {
        showLoginModal();
        return;
    }
    
    if (!confirm('确定要购买这件作品吗？')) return;
    
    const result = await apiRequest(`${API_BASE}/purchase`, 'POST', {
        artwork_id: artworkId,
        buyer_id: currentUser.id
    });
    
    if (result.error) {
        showToast(result.error, 'error');
    } else {
        showToast('购买成功！证书已生成');
        if (result.certificate) {
            window.open(`/api/certificate?id=${result.certificate.id}`, '_blank');
        }
        renderPage(currentPage);
    }
}

async function toggleCollection(artworkId) {
    if (!currentUser) {
        showLoginModal();
        return;
    }
    
    const collections = await apiRequest(`${API_BASE}/collections?user_id=${currentUser.id}`);
    const isCollected = collections.some(c => c.artwork_id === artworkId);
    
    const endpoint = isCollected ? '/api/collections/remove' : '/api/collections/add';
    const result = await apiRequest(endpoint, 'POST', {
        user_id: currentUser.id,
        artwork_id: artworkId
    });
    
    showToast(result.message);
    renderPage(currentPage);
}

async function removeFromCollection(artworkId) {
    if (!confirm('确定要取消收藏吗？')) return;
    
    const result = await apiRequest('/api/collections/remove', 'POST', {
        user_id: currentUser.id,
        artwork_id: artworkId
    });
    
    showToast(result.message);
    renderPage(currentPage);
}

async function toggleFollow(artistId) {
    if (!currentUser) {
        showLoginModal();
        return;
    }
    
    const follows = await apiRequest(`${API_BASE}/follows?user_id=${currentUser.id}`);
    const isFollowing = follows.some(f => f.artist_id === artistId);
    
    const endpoint = isFollowing ? '/api/follows/remove' : '/api/follows/add';
    const result = await apiRequest(endpoint, 'POST', {
        follower_id: currentUser.id,
        artist_id: artistId
    });
    
    showToast(result.message);
    renderPage(currentPage);
}

async function placeBid(auctionId) {
    if (!currentUser) {
        showLoginModal();
        return;
    }
    
    const bidAmount = parseFloat(document.getElementById('bidAmount').value);
    if (!bidAmount || bidAmount <= 0) {
        showToast('请输入有效的出价金额', 'error');
        return;
    }
    
    const result = await apiRequest('/api/auctions/bid', 'POST', {
        auction_id: auctionId,
        user_id: currentUser.id,
        bid_amount: bidAmount
    });
    
    if (result.error) {
        showToast(result.error, 'error');
    } else {
        showToast('出价成功！');
        renderPage(currentPage);
    }
}

function navigateTo(page, param = null) {
    currentPage = page;
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.toggle('active', link.dataset.page === page);
    });
    renderPage(page, param);
}

async function renderPage(page, param = null) {
    const container = document.getElementById('pageContainer');
    container.innerHTML = '<div style="text-align: center; padding: 3rem; color: #666;">加载中...</div>';
    
    let content = '';
    try {
        switch(page) {
            case 'home':
                content = await renderHomePage();
                break;
            case 'artworks':
                content = await renderArtworksPage();
                break;
            case 'artists':
                content = await renderArtistsPage();
                break;
            case 'exhibitions':
                content = await renderExhibitionsPage();
                break;
            case 'auctions':
                content = await renderAuctionsPage();
                break;
            case 'artwork-detail':
                content = await renderArtworkDetailPage(param);
                break;
            case 'artist-profile':
                content = await renderArtistProfilePage(param);
                break;
            case 'auction-detail':
                content = await renderAuctionDetailPage(param);
                break;
            case 'exhibition-detail':
                content = await renderExhibitionDetailPage(param);
                break;
            case 'profile':
                content = await renderProfilePage();
                break;
            case 'my-collections':
                content = await renderMyCollectionsPage();
                break;
            case 'my-certificates':
                content = await renderMyCertificatesPage();
                break;
            case 'create-artwork':
                content = await renderCreateArtworkPage();
                break;
            case 'create-exhibition':
                content = await renderCreateExhibitionPage();
                break;
            default:
                content = await renderHomePage();
        }
    } catch (error) {
        console.error('渲染页面错误:', error);
        content = '<div class="empty-state"><div class="empty-state-icon">❌</div><div class="empty-state-text">页面加载失败</div></div>';
    }
    
    container.innerHTML = content;
    
    if (page === 'auctions' || page === 'home' || page === 'auction-detail') {
        startAuctionTimers();
    }
    
    if (page === 'create-artwork') {
        setupCreateArtworkForm();
    }
    
    if (page === 'create-exhibition') {
        setupCreateExhibitionForm();
    }
}

function startAuctionTimers() {
    Object.values(auctionTimers).forEach(timer => clearInterval(timer));
    auctionTimers = {};
    
    document.querySelectorAll('[id^="timer-"]').forEach(el => {
        const auctionId = el.id.replace('timer-', '');
        auctionTimers[auctionId] = setInterval(() => {
            const auctionsData = document.querySelectorAll('.auction-card, .auction-timer');
            auctionsData.forEach(() => {
                const timerEl = document.getElementById(`timer-${auctionId}`);
                if (timerEl && !timerEl.textContent.includes('已结束')) {
                    const auctions = JSON.parse(localStorage.getItem('auctions') || '[]');
                    const auction = auctions.find(a => a.id === auctionId);
                    if (auction) {
                        timerEl.textContent = getAuctionTimeLeft(auction.end_time);
                    }
                }
            });
        }, 1000);
    });
}

function setupCreateArtworkForm() {
    const form = document.getElementById('createArtworkForm');
    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const tagsStr = document.getElementById('artworkTags').value;
            const tags = tagsStr ? tagsStr.split(',').map(t => t.trim()).filter(t => t) : [];
            
            const artworkData = {
                artist_id: currentUser.id,
                title: document.getElementById('artworkTitle').value,
                description: document.getElementById('artworkDescription').value,
                tags: tags,
                creation_date: document.getElementById('artworkCreationDate').value,
                image_url: document.getElementById('artworkImageUrl').value,
                pricing_mode: document.getElementById('artworkPricingMode').value,
                price: parseFloat(document.getElementById('artworkPrice').value) || 0
            };
            
            const result = await apiRequest('/api/artworks/create', 'POST', artworkData);
            if (result.error) {
                showToast(result.error, 'error');
            } else {
                showToast('作品上传成功！');
                
                if (artworkData.pricing_mode === 'auction') {
                    if (confirm('是否立即为这件作品创建拍卖？')) {
                        const startPrice = parseFloat(prompt('请输入起拍价（¥）：', artworkData.price || '100'));
                        if (startPrice && startPrice > 0) {
                            const minIncrement = parseFloat(prompt('请输入最低加价额（¥）：', '10')) || 10;
                            const durationHours = parseInt(prompt('请输入拍卖持续时间（小时）：', '24')) || 24;
                            const endTime = Math.floor(Date.now() / 1000) + durationHours * 3600;
                            
                            const auctionResult = await apiRequest('/api/auctions/create', 'POST', {
                                artwork_id: result.artwork.id,
                                start_price: startPrice,
                                min_increment: minIncrement,
                                end_time: endTime
                            });
                            
                            if (auctionResult.error) {
                                showToast(auctionResult.error, 'error');
                            } else {
                                showToast('拍卖创建成功！');
                            }
                        }
                    }
                }
                
                navigateTo('profile');
            }
        });
    }
}

function setupCreateExhibitionForm() {
    const form = document.getElementById('createExhibitionForm');
    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const selectedArtworks = Array.from(document.querySelectorAll('input[name="artworkIds"]:checked'))
                .map(cb => cb.value);
            
            if (selectedArtworks.length === 0) {
                showToast('请至少选择一件作品', 'error');
                return;
            }
            
            const exhibitionData = {
                curator_id: currentUser.id,
                title: document.getElementById('exhibitionTitle').value,
                curator_statement: document.getElementById('exhibitionStatement').value,
                artwork_ids: selectedArtworks,
                start_date: document.getElementById('exhibitionStartDate').value,
                end_date: document.getElementById('exhibitionEndDate').value
            };
            
            const result = await apiRequest('/api/exhibitions/create', 'POST', exhibitionData);
            if (result.error) {
                showToast(result.error, 'error');
            } else {
                showToast('展览创建成功！');
                navigateTo('exhibitions');
            }
        });
    }
}

document.addEventListener('DOMContentLoaded', () => {
    updateAuthUI();
    
    document.getElementById('loginBtn').addEventListener('click', showLoginModal);
    document.getElementById('registerBtn').addEventListener('click', showRegisterModal);
    document.getElementById('logoutBtn').addEventListener('click', logout);
    
    document.getElementById('userDropdownBtn').addEventListener('click', () => {
        document.getElementById('dropdownMenu').classList.toggle('show');
    });
    
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.dropdown')) {
            document.getElementById('dropdownMenu').classList.remove('show');
        }
    });
    
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            navigateTo(link.dataset.page);
        });
    });
    
    document.getElementById('modalContainer').addEventListener('click', (e) => {
        if (e.target.id === 'modalOverlay') {
            closeModal();
        }
    });
    
    renderPage('home');
});
