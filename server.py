#!/usr/bin/env python3
import http.server
import socketserver
import json
import os
import uuid
import time
import hashlib
import urllib.parse
from datetime import datetime, timedelta

DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')
STATIC_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'static')

def load_json(filename):
    path = os.path.join(DATA_DIR, filename)
    if not os.path.exists(path):
        return []
    with open(path, 'r', encoding='utf-8') as f:
        try:
            return json.load(f)
        except json.JSONDecodeError:
            return []

def save_json(filename, data):
    path = os.path.join(DATA_DIR, filename)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

def hash_password(password):
    return hashlib.sha256(password.encode('utf-8')).hexdigest()

def generate_id():
    return str(uuid.uuid4())[:16]

def get_timestamp():
    return int(time.time())

def parse_post_data(body):
    try:
        return json.loads(body)
    except json.JSONDecodeError:
        return {}

class ArtAPIHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=STATIC_DIR, **kwargs)

    def send_json_response(self, data, status=200):
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()
        self.wfile.write(json.dumps(data, ensure_ascii=False).encode('utf-8'))

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        query = urllib.parse.parse_qs(parsed.query)

        if path == '/api/users':
            users = load_json('users.json')
            for u in users:
                u.pop('password', None)
            return self.send_json_response(users)
        elif path == '/api/users/profile':
            user_id = query.get('user_id', [None])[0]
            users = load_json('users.json')
            user = next((u for u in users if u['id'] == user_id), None)
            if user:
                user.pop('password', None)
                return self.send_json_response(user)
            return self.send_json_response({'error': '用户不存在'}, 404)
        elif path == '/api/artworks':
            artworks = load_json('artworks.json')
            users = load_json('users.json')
            artist_map = {u['id']: u['username'] for u in users}
            for a in artworks:
                a['artist_name'] = artist_map.get(a['artist_id'], '未知艺术家')
            return self.send_json_response(artworks)
        elif path == '/api/artworks/detail':
            artwork_id = query.get('id', [None])[0]
            artworks = load_json('artworks.json')
            artwork = next((a for a in artworks if a['id'] == artwork_id), None)
            if artwork:
                users = load_json('users.json')
                artist = next((u for u in users if u['id'] == artwork['artist_id']), None)
                if artist:
                    artwork['artist_name'] = artist['username']
                    artwork['artist_bio'] = artist.get('bio', '')
                return self.send_json_response(artwork)
            return self.send_json_response({'error': '作品不存在'}, 404)
        elif path == '/api/artworks/by_artist':
            artist_id = query.get('artist_id', [None])[0]
            artworks = load_json('artworks.json')
            artist_works = [a for a in artworks if a['artist_id'] == artist_id]
            users = load_json('users.json')
            artist_map = {u['id']: u['username'] for u in users}
            for a in artist_works:
                a['artist_name'] = artist_map.get(a['artist_id'], '未知艺术家')
            return self.send_json_response(artist_works)
        elif path == '/api/exhibitions':
            exhibitions = load_json('exhibitions.json')
            artworks = load_json('artworks.json')
            users = load_json('users.json')
            artist_map = {u['id']: u['username'] for u in users}
            artwork_map = {a['id']: a for a in artworks}
            for e in exhibitions:
                curator = next((u for u in users if u['id'] == e['curator_id']), None)
                e['curator_name'] = curator['username'] if curator else '未知策展人'
                e['artworks_detail'] = []
                if 'artwork_orders' in e and e['artwork_orders']:
                    sorted_orders = sorted(e['artwork_orders'], key=lambda x: x['display_order'])
                    for order_item in sorted_orders:
                        aw = artwork_map.get(order_item['artwork_id'])
                        if aw:
                            aw['artist_name'] = artist_map.get(aw['artist_id'], '未知艺术家')
                            aw['display_order'] = order_item['display_order']
                            e['artworks_detail'].append(aw)
                else:
                    for aid in e['artwork_ids']:
                        aw = artwork_map.get(aid)
                        if aw:
                            aw['artist_name'] = artist_map.get(aw['artist_id'], '未知艺术家')
                            e['artworks_detail'].append(aw)
            return self.send_json_response(exhibitions)
        elif path == '/api/auctions':
            auctions = load_json('auctions.json')
            artworks = load_json('artworks.json')
            users = load_json('users.json')
            artist_map = {u['id']: u['username'] for u in users}
            artwork_map = {a['id']: a for a in artworks}
            for a in auctions:
                aw = artwork_map.get(a['artwork_id'])
                if aw:
                    a['artwork'] = aw
                    a['artwork']['artist_name'] = artist_map.get(aw['artist_id'], '未知艺术家')
                bidder_map = {}
                for bid in a['bids']:
                    bidder = next((u for u in users if u['id'] == bid['user_id']), None)
                    bidder_map[bid['user_id']] = bidder['username'] if bidder else '未知用户'
                    bid['user_name'] = bidder_map[bid['user_id']]
            return self.send_json_response(auctions)
        elif path == '/api/collections':
            user_id = query.get('user_id', [None])[0]
            collections = load_json('collections.json')
            user_collections = [c for c in collections if c['user_id'] == user_id]
            artworks = load_json('artworks.json')
            users = load_json('users.json')
            artist_map = {u['id']: u['username'] for u in users}
            artwork_map = {a['id']: a for a in artworks}
            for c in user_collections:
                aw = artwork_map.get(c['artwork_id'])
                if aw:
                    aw['artist_name'] = artist_map.get(aw['artist_id'], '未知艺术家')
                    c['artwork'] = aw
            return self.send_json_response(user_collections)
        elif path == '/api/collections/fans':
            artist_id = query.get('artist_id', [None])[0]
            artworks = load_json('artworks.json')
            artist_artwork_ids = [a['id'] for a in artworks if a['artist_id'] == artist_id]
            collections = load_json('collections.json')
            fans = [c for c in collections if c['artwork_id'] in artist_artwork_ids]
            users = load_json('users.json')
            user_map = {u['id']: u for u in users}
            artwork_map = {a['id']: a for a in artworks}
            for f in fans:
                u = user_map.get(f['user_id'])
                if u:
                    f['user_name'] = u['username']
                aw = artwork_map.get(f['artwork_id'])
                if aw:
                    f['artwork_title'] = aw['title']
            return self.send_json_response(fans)
        elif path == '/api/follows':
            user_id = query.get('user_id', [None])[0]
            follows = load_json('follows.json')
            user_follows = [f for f in follows if f['follower_id'] == user_id]
            users = load_json('users.json')
            user_map = {u['id']: u for u in users}
            for f in user_follows:
                artist = user_map.get(f['artist_id'])
                if artist:
                    artist.pop('password', None)
                    f['artist'] = artist
            return self.send_json_response(user_follows)
        elif path == '/api/followers':
            artist_id = query.get('artist_id', [None])[0]
            follows = load_json('follows.json')
            followers = [f for f in follows if f['artist_id'] == artist_id]
            users = load_json('users.json')
            user_map = {u['id']: u for u in users}
            for f in followers:
                follower = user_map.get(f['follower_id'])
                if follower:
                    follower.pop('password', None)
                    f['follower'] = follower
            return self.send_json_response(followers)
        elif path == '/api/recommendations':
            user_id = query.get('user_id', [None])[0]
            collections = load_json('collections.json')
            user_collections = [c for c in collections if c['user_id'] == user_id]
            artworks = load_json('artworks.json')
            users = load_json('users.json')
            artist_map = {u['id']: u['username'] for u in users}
            collected_ids = [c['artwork_id'] for c in user_collections]
            collected_artworks = [a for a in artworks if a['id'] in collected_ids]
            style_tags = set()
            for a in collected_artworks:
                for tag in a.get('tags', []):
                    style_tags.add(tag)
            recommendations = []
            for a in artworks:
                if a['id'] not in collected_ids:
                    match_score = sum(1 for tag in a.get('tags', []) if tag in style_tags)
                    if match_score > 0:
                        a['match_score'] = match_score
                        a['artist_name'] = artist_map.get(a['artist_id'], '未知艺术家')
                        recommendations.append(a)
            recommendations.sort(key=lambda x: x.get('match_score', 0), reverse=True)
            return self.send_json_response(recommendations[:10])
        elif path == '/api/certificates':
            user_id = query.get('user_id', [None])[0]
            certificates = load_json('certificates.json')
            user_certs = [c for c in certificates if c['buyer_id'] == user_id]
            artworks = load_json('artworks.json')
            users = load_json('users.json')
            user_map = {u['id']: u['username'] for u in users}
            artwork_map = {a['id']: a for a in artworks}
            for c in user_certs:
                aw = artwork_map.get(c['artwork_id'])
                if aw:
                    c['artwork_title'] = aw['title']
                    c['artist_name'] = user_map.get(aw['artist_id'], '未知艺术家')
                c['buyer_name'] = user_map.get(c['buyer_id'], '未知用户')
            return self.send_json_response(user_certs)
        elif path == '/api/certificate':
            cert_id = query.get('id', [None])[0]
            certificates = load_json('certificates.json')
            cert = next((c for c in certificates if c['id'] == cert_id), None)
            if cert:
                artworks = load_json('artworks.json')
                users = load_json('users.json')
                artwork = next((a for a in artworks if a['id'] == cert['artwork_id']), None)
                buyer = next((u for u in users if u['id'] == cert['buyer_id']), None)
                artist = next((u for u in users if u['id'] == cert['artist_id']), None)
                html_content = self.generate_certificate_html(cert, artwork, buyer, artist)
                self.send_response(200)
                self.send_header('Content-Type', 'text/html; charset=utf-8')
                self.end_headers()
                self.wfile.write(html_content.encode('utf-8'))
                return
            return self.send_json_response({'error': '证书不存在'}, 404)
        elif path == '/' or path == '/index.html':
            return super().do_GET()
        else:
            return super().do_GET()

    def generate_certificate_html(self, cert, artwork, buyer, artist):
        purchase_date = datetime.fromtimestamp(cert['purchase_date']).strftime('%Y年%m月%d日 %H:%M:%S')
        return f'''<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <title>数字所有权证书 - {artwork["title"] if artwork else "作品"}</title>
    <style>
        body {{
            font-family: 'Georgia', serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            display: flex;
            justify-content: center;
            align-items: center;
            margin: 0;
            padding: 20px;
        }}
        .certificate {{
            background: white;
            padding: 60px;
            border-radius: 20px;
            box-shadow: 0 20px 60px rgba(0,0,0,0.3);
            max-width: 800px;
            width: 100%;
            text-align: center;
            border: 10px double #d4af37;
            position: relative;
        }}
        .certificate::before {{
            content: '';
            position: absolute;
            top: 10px;
            left: 10px;
            right: 10px;
            bottom: 10px;
            border: 2px solid #d4af37;
            border-radius: 10px;
            pointer-events: none;
        }}
        h1 {{
            color: #2d1b4e;
            font-size: 36px;
            margin-bottom: 10px;
            letter-spacing: 4px;
        }}
        .subtitle {{
            color: #666;
            font-size: 18px;
            margin-bottom: 40px;
            font-style: italic;
        }}
        .cert-id {{
            background: #f0f0f0;
            padding: 10px 20px;
            border-radius: 5px;
            display: inline-block;
            margin-bottom: 30px;
            font-family: monospace;
            color: #333;
        }}
        .artwork-image {{
            max-width: 300px;
            max-height: 200px;
            border-radius: 10px;
            margin: 20px auto;
            box-shadow: 0 5px 15px rgba(0,0,0,0.2);
        }}
        .info-section {{
            margin: 30px 0;
            text-align: left;
            padding: 0 40px;
        }}
        .info-row {{
            display: flex;
            margin: 15px 0;
            border-bottom: 1px dashed #ddd;
            padding-bottom: 10px;
        }}
        .info-label {{
            width: 120px;
            color: #666;
            font-weight: bold;
        }}
        .info-value {{
            flex: 1;
            color: #2d1b4e;
        }}
        .seal {{
            margin-top: 40px;
            width: 100px;
            height: 100px;
            border: 3px solid #d4af37;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            margin-left: auto;
            margin-right: auto;
            color: #d4af37;
            font-weight: bold;
            transform: rotate(-15deg);
            font-size: 14px;
        }}
        .date {{
            margin-top: 20px;
            color: #666;
            font-size: 14px;
        }}
        .qr-placeholder {{
            width: 80px;
            height: 80px;
            background: #f0f0f0;
            margin: 20px auto;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 10px;
            color: #999;
            border: 1px solid #ddd;
        }}
    </style>
</head>
<body>
    <div class="certificate">
        <h1>数字所有权证书</h1>
        <p class="subtitle">DIGITAL OWNERSHIP CERTIFICATE</p>
        <div class="cert-id">证书编号: {cert['id']}</div>
        <br>
        {f'<img src="{artwork["image_url"]}" alt="{artwork["title"]}" class="artwork-image">' if artwork and artwork.get('image_url') else ''}
        <div class="info-section">
            <div class="info-row">
                <span class="info-label">作品名称:</span>
                <span class="info-value">{artwork["title"] if artwork else "未知作品"}</span>
            </div>
            <div class="info-row">
                <span class="info-label">作品编号:</span>
                <span class="info-value">{cert['artwork_id']}</span>
            </div>
            <div class="info-row">
                <span class="info-label">艺术家:</span>
                <span class="info-value">{artist["username"] if artist else "未知艺术家"}</span>
            </div>
            <div class="info-row">
                <span class="info-label">购买者:</span>
                <span class="info-value">{buyer["username"] if buyer else "未知用户"}</span>
            </div>
            <div class="info-row">
                <span class="info-label">购买价格:</span>
                <span class="info-value">¥{cert['price']}</span>
            </div>
            <div class="info-row">
                <span class="info-label">交易哈希:</span>
                <span class="info-value" style="font-family:monospace; font-size:12px;">{cert['transaction_hash']}</span>
            </div>
        </div>
        <div class="qr-placeholder">QR</div>
        <div class="seal">数字艺术<br>认证中心</div>
        <p class="date">签发日期: {purchase_date}</p>
        <p style="margin-top:30px; color:#999; font-size:12px;">
            本证书证明持有人对上述数字艺术品拥有合法所有权
        </p>
    </div>
</body>
</html>'''

    def do_PUT(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        content_length = int(self.headers.get('Content-Length', 0))
        body = self.rfile.read(content_length).decode('utf-8')
        data = parse_post_data(body)
        
        path_parts = path.strip('/').split('/')
        if len(path_parts) >= 5 and path_parts[0] == 'api' and path_parts[1] == 'exhibitions' and path_parts[3] == 'artworks' and path_parts[5] == 'order':
            exhibition_id = path_parts[2]
            artwork_id = path_parts[4]
            new_order = int(data.get('new_order', 0))
            
            exhibitions = load_json('exhibitions.json')
            exhibition = next((e for e in exhibitions if e['id'] == exhibition_id), None)
            if not exhibition:
                return self.send_json_response({'error': '展览不存在'}, 404)
            
            if 'artwork_orders' not in exhibition or not exhibition['artwork_orders']:
                exhibition['artwork_orders'] = [{'artwork_id': aid, 'display_order': idx} for idx, aid in enumerate(exhibition['artwork_ids'])]
            
            target_item = next((item for item in exhibition['artwork_orders'] if item['artwork_id'] == artwork_id), None)
            if not target_item:
                return self.send_json_response({'error': '该作品不在展览中'}, 404)
            
            old_order = target_item['display_order']
            
            if new_order < 0 or new_order >= len(exhibition['artwork_orders']):
                return self.send_json_response({'error': '无效的顺序位置'}, 400)
            
            for item in exhibition['artwork_orders']:
                if old_order < new_order:
                    if item['display_order'] > old_order and item['display_order'] <= new_order:
                        item['display_order'] -= 1
                elif old_order > new_order:
                    if item['display_order'] >= new_order and item['display_order'] < old_order:
                        item['display_order'] += 1
            
            target_item['display_order'] = new_order
            
            exhibition['artwork_orders'].sort(key=lambda x: x['display_order'])
            exhibition['artwork_ids'] = [item['artwork_id'] for item in exhibition['artwork_orders']]
            
            save_json('exhibitions.json', exhibitions)
            return self.send_json_response({'message': '顺序调整成功', 'exhibition': exhibition})
        
        return self.send_json_response({'error': '接口不存在'}, 404)

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        content_length = int(self.headers.get('Content-Length', 0))
        body = self.rfile.read(content_length).decode('utf-8')
        data = parse_post_data(body)

        if path == '/api/register':
            username = data.get('username', '').strip()
            password = data.get('password', '')
            role = data.get('role', 'user')
            if not username or not password:
                return self.send_json_response({'error': '用户名和密码不能为空'}, 400)
            users = load_json('users.json')
            if any(u['username'] == username for u in users):
                return self.send_json_response({'error': '用户名已存在'}, 400)
            new_user = {
                'id': generate_id(),
                'username': username,
                'password': hash_password(password),
                'role': role,
                'bio': data.get('bio', ''),
                'style': data.get('style', ''),
                'avatar': data.get('avatar', ''),
                'created_at': get_timestamp()
            }
            users.append(new_user)
            save_json('users.json', users)
            new_user.pop('password', None)
            return self.send_json_response({'message': '注册成功', 'user': new_user})
        elif path == '/api/login':
            username = data.get('username', '').strip()
            password = data.get('password', '')
            users = load_json('users.json')
            user = next((u for u in users if u['username'] == username and u['password'] == hash_password(password)), None)
            if user:
                user.pop('password', None)
                return self.send_json_response({'message': '登录成功', 'user': user})
            return self.send_json_response({'error': '用户名或密码错误'}, 401)
        elif path == '/api/users/update':
            user_id = data.get('user_id', '')
            users = load_json('users.json')
            user = next((u for u in users if u['id'] == user_id), None)
            if not user:
                return self.send_json_response({'error': '用户不存在'}, 404)
            user['bio'] = data.get('bio', user.get('bio', ''))
            user['style'] = data.get('style', user.get('style', ''))
            user['avatar'] = data.get('avatar', user.get('avatar', ''))
            save_json('users.json', users)
            user.pop('password', None)
            return self.send_json_response({'message': '更新成功', 'user': user})
        elif path == '/api/artworks/create':
            artist_id = data.get('artist_id', '')
            users = load_json('users.json')
            artist = next((u for u in users if u['id'] == artist_id), None)
            if not artist:
                return self.send_json_response({'error': '艺术家不存在'}, 404)
            new_artwork = {
                'id': generate_id(),
                'title': data.get('title', ''),
                'description': data.get('description', ''),
                'tags': data.get('tags', []),
                'creation_date': data.get('creation_date', ''),
                'image_url': data.get('image_url', ''),
                'pricing_mode': data.get('pricing_mode', 'fixed'),
                'price': float(data.get('price', 0)),
                'artist_id': artist_id,
                'created_at': get_timestamp(),
                'status': 'available'
            }
            artworks = load_json('artworks.json')
            artworks.append(new_artwork)
            save_json('artworks.json', artworks)
            return self.send_json_response({'message': '作品上传成功', 'artwork': new_artwork})
        elif path == '/api/exhibitions/create':
            curator_id = data.get('curator_id', '')
            artwork_ids = data.get('artwork_ids', [])
            artwork_orders = [{'artwork_id': aid, 'display_order': idx} for idx, aid in enumerate(artwork_ids)]
            new_exhibition = {
                'id': generate_id(),
                'title': data.get('title', ''),
                'curator_statement': data.get('curator_statement', ''),
                'artwork_ids': artwork_ids,
                'artwork_orders': artwork_orders,
                'start_date': data.get('start_date', ''),
                'end_date': data.get('end_date', ''),
                'curator_id': curator_id,
                'created_at': get_timestamp()
            }
            exhibitions = load_json('exhibitions.json')
            exhibitions.append(new_exhibition)
            save_json('exhibitions.json', exhibitions)
            return self.send_json_response({'message': '展览创建成功', 'exhibition': new_exhibition})
        elif path == '/api/auctions/create':
            artwork_id = data.get('artwork_id', '')
            new_auction = {
                'id': generate_id(),
                'artwork_id': artwork_id,
                'start_price': float(data.get('start_price', 0)),
                'min_increment': float(data.get('min_increment', 10)),
                'end_time': int(data.get('end_time', get_timestamp() + 86400)),
                'current_price': float(data.get('start_price', 0)),
                'highest_bidder_id': None,
                'bids': [],
                'status': 'active',
                'created_at': get_timestamp()
            }
            auctions = load_json('auctions.json')
            auctions.append(new_auction)
            save_json('auctions.json', auctions)
            return self.send_json_response({'message': '拍卖创建成功', 'auction': new_auction})
        elif path == '/api/auctions/bid':
            auction_id = data.get('auction_id', '')
            user_id = data.get('user_id', '')
            bid_amount = float(data.get('bid_amount', 0))
            
            auctions = load_json('auctions.json')
            auction = next((a for a in auctions if a['id'] == auction_id), None)
            if not auction:
                return self.send_json_response({'error': '拍卖不存在'}, 404)
            if auction['status'] != 'active':
                return self.send_json_response({'error': '拍卖已结束'}, 400)
            if get_timestamp() > auction['end_time']:
                auction['status'] = 'ended'
                save_json('auctions.json', auctions)
                return self.send_json_response({'error': '拍卖已结束'}, 400)
            
            min_required_bid = auction['current_price'] + auction['min_increment']
            if bid_amount < min_required_bid:
                return self.send_json_response({'error': f'出价必须不低于当前价格加最低加价额: {min_required_bid}'}, 400)
            
            auctions = load_json('auctions.json')
            auction = next((a for a in auctions if a['id'] == auction_id), None)
            
            if not auction or auction['status'] != 'active':
                return self.send_json_response({'error': '拍卖状态已变更，请刷新后重试'}, 400)
            
            current_min_bid = auction['current_price'] + auction['min_increment']
            if bid_amount < current_min_bid:
                return self.send_json_response({'error': '已有更高出价，请提高出价金额'}, 400)
            
            new_bid = {
                'user_id': user_id,
                'amount': bid_amount,
                'timestamp': get_timestamp()
            }
            auction['bids'].append(new_bid)
            auction['current_price'] = bid_amount
            auction['highest_bidder_id'] = user_id
            save_json('auctions.json', auctions)
            return self.send_json_response({'message': '出价成功', 'auction': auction})
        elif path == '/api/purchase':
            artwork_id = data.get('artwork_id', '')
            buyer_id = data.get('buyer_id', '')
            artworks = load_json('artworks.json')
            artwork = next((a for a in artworks if a['id'] == artwork_id), None)
            if not artwork:
                return self.send_json_response({'error': '作品不存在'}, 404)
            if artwork['pricing_mode'] == 'auction':
                auctions = load_json('auctions.json')
                auction = next((a for a in auctions if a['artwork_id'] == artwork_id and a['status'] == 'active'), None)
                if auction:
                    return self.send_json_response({'error': '该作品正在拍卖中，请通过拍卖渠道购买'}, 400)
            if artwork['status'] != 'available':
                return self.send_json_response({'error': '该作品已售出'}, 400)
            price = artwork['price']
            transaction_id = generate_id()
            transaction_hash = hashlib.sha256(f"{transaction_id}{buyer_id}{artwork_id}{get_timestamp()}".encode()).hexdigest()
            new_transaction = {
                'id': transaction_id,
                'artwork_id': artwork_id,
                'buyer_id': buyer_id,
                'seller_id': artwork['artist_id'],
                'price': price,
                'transaction_hash': transaction_hash,
                'type': 'purchase',
                'created_at': get_timestamp()
            }
            transactions = load_json('transactions.json')
            transactions.append(new_transaction)
            save_json('transactions.json', transactions)
            cert_timestamp = get_timestamp()
            cert_id = hashlib.sha256(f"{artwork['artist_id']}:{artwork_id}:{buyer_id}:{cert_timestamp}".encode()).hexdigest()[:32]
            new_certificate = {
                'id': cert_id,
                'artwork_id': artwork_id,
                'buyer_id': buyer_id,
                'artist_id': artwork['artist_id'],
                'price': price,
                'transaction_hash': transaction_hash,
                'purchase_date': cert_timestamp
            }
            certificates = load_json('certificates.json')
            certificates.append(new_certificate)
            save_json('certificates.json', certificates)
            artwork['status'] = 'sold'
            artwork['owner_id'] = buyer_id
            save_json('artworks.json', artworks)
            return self.send_json_response({'message': '购买成功', 'certificate': new_certificate, 'transaction': new_transaction})
        elif path == '/api/collections/add':
            user_id = data.get('user_id', '')
            artwork_id = data.get('artwork_id', '')
            collections = load_json('collections.json')
            existing = next((c for c in collections if c['user_id'] == user_id and c['artwork_id'] == artwork_id), None)
            if existing:
                return self.send_json_response({'message': '已收藏该作品'})
            new_collection = {
                'id': generate_id(),
                'user_id': user_id,
                'artwork_id': artwork_id,
                'created_at': get_timestamp()
            }
            collections.append(new_collection)
            save_json('collections.json', collections)
            return self.send_json_response({'message': '收藏成功', 'collection': new_collection})
        elif path == '/api/collections/remove':
            user_id = data.get('user_id', '')
            artwork_id = data.get('artwork_id', '')
            collections = load_json('collections.json')
            collections = [c for c in collections if not (c['user_id'] == user_id and c['artwork_id'] == artwork_id)]
            save_json('collections.json', collections)
            return self.send_json_response({'message': '取消收藏成功'})
        elif path == '/api/follows/add':
            follower_id = data.get('follower_id', '')
            artist_id = data.get('artist_id', '')
            follows = load_json('follows.json')
            existing = next((f for f in follows if f['follower_id'] == follower_id and f['artist_id'] == artist_id), None)
            if existing:
                return self.send_json_response({'message': '已关注该艺术家'})
            new_follow = {
                'id': generate_id(),
                'follower_id': follower_id,
                'artist_id': artist_id,
                'created_at': get_timestamp()
            }
            follows.append(new_follow)
            save_json('follows.json', follows)
            return self.send_json_response({'message': '关注成功', 'follow': new_follow})
        elif path == '/api/follows/remove':
            follower_id = data.get('follower_id', '')
            artist_id = data.get('artist_id', '')
            follows = load_json('follows.json')
            follows = [f for f in follows if not (f['follower_id'] == follower_id and f['artist_id'] == artist_id)]
            save_json('follows.json', follows)
            return self.send_json_response({'message': '取消关注成功'})
        else:
            return self.send_json_response({'error': '接口不存在'}, 404)

def main():
    PORT = 8080
    handler = ArtAPIHandler
    with socketserver.TCPServer(("", PORT), handler) as httpd:
        print(f"数字艺术拍卖平台服务器已启动")
        print(f"访问地址: http://localhost:{PORT}")
        print(f"按 Ctrl+C 停止服务器")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n服务器已停止")
            httpd.server_close()

if __name__ == '__main__':
    main()
