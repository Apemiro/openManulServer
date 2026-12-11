function run_globe() {
    'use strict';
    if (typeof h3 === 'undefined') { alert('h3-js 未加载'); return; }
    var canvas = document.getElementById('globe');

    // ==========================================
    // 1. 样例数据 & 模拟后端 (纯前端演示用)
    // ==========================================
    var zoos = [
        { ID: 'Xi-Ning', lat: 36.6276, lng: 101.736, name: { en: 'Xining Wildlife Park', zh: '西宁野生动物园' }, zoo_site: 'https://space.bilibili.com/525328268' },
        { ID: 'NSKZOO', lat: 55.0552, lng: 82.879, name: { en: 'Novosibirsk Zoo', ru: 'Новосибирский зоопарк', zh: '新西伯利亚动物园' }, zoo_site: 'https://zoonovosib.ru' },
        { ID: 'Moscow', lat: 55.7611, lng: 37.5783, name: { en: 'Moscow Zoo', ru: 'Московский зоопарк', zh: '莫斯科动物园' }, zoo_site: 'https://www.moscowzoo.ru' }
    ];

    // 拦截 htmx 的请求，用前端 JS 直接返回 HTML，不需要真实后端
    document.body.addEventListener('htmx:beforeRequest', function(evt) {
        if (evt.detail.path === '/get-zoo-details') {
            evt.preventDefault(); 
            var zooId = evt.detail.parameters.zooId;
            var zoo = zoos.find(z => z.ID === zooId);
            if (zoo) {
                var html = '<div class="zoo-card">' +
                    '<span class="close-btn" onclick="document.getElementById(\'popup-container\').innerHTML = \'\'">✕</span>' +
                    '<h3>' + zoo.name.zh + '</h3>' +
                    '<p>' + zoo.name.en + '</p>' +
                    (zoo.name.ru ? '<p>' + zoo.name.ru + '</p>' : '') +
                    '<p>经度: ' + zoo.lng + ', 纬度: ' + zoo.lat + '</p>' +
                    '<a href="' + zoo.zoo_site + '" target="_blank">访问官网</a>' +
                '</div>';
                document.getElementById('popup-container').innerHTML = html;
            }
        }
    });

    var gl = canvas.getContext('webgl', { antialias: true, alpha: false });
    if (!gl) return;

    var rotX = 0.3, rotY = 0.5, scale = 1.0;
    var isDragging = false, lastX = 0, lastY = 0;

    var program, aPos, aNormal, aColor;
    var uProj, uView, uLightDir;
    var posBuf, nrmBuf, colorBuf, idxBuf;
    var totalIndices = 0;

    // --- 着色器 ---
    var vsSource = [
        'attribute vec3 aPos;',
        'attribute vec3 aNormal;',
        'attribute vec3 aColor;',
        'uniform mat4 uProj;',
        'uniform mat4 uView;',
        'varying vec3 vNormal;',
        'varying vec3 vColor;',
        'void main() {',
        '  gl_Position = uProj * uView * vec4(aPos, 1.0);',
        '  vNormal = normalize((uView * vec4(aNormal, 0.0)).xyz);',
        '  vColor = aColor;',
        '}'
    ].join('\n');

    var fsSource = [
        'precision mediump float;',
        'varying vec3 vNormal;',
        'varying vec3 vColor;',
        'uniform vec3 uLightDir;',
        'void main() {',
        '  float ndotl = max(0.0, dot(vNormal, uLightDir));',
        '  float shade = 0.5 + 0.5 * ndotl;',
        '  gl_FragColor = vec4(vColor * shade, 1.0);',
        '}'
    ].join('\n');

    function compile(type, src) {
        var s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return null; }
        return s;
    }

    function initGL() {
        program = gl.createProgram();
        gl.attachShader(program, compile(gl.VERTEX_SHADER, vsSource));
        gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fsSource));
        gl.linkProgram(program);
        gl.useProgram(program);

        aPos = gl.getAttribLocation(program, 'aPos');
        aNormal = gl.getAttribLocation(program, 'aNormal');
        aColor = gl.getAttribLocation(program, 'aColor');
        uProj = gl.getUniformLocation(program, 'uProj');
        uView = gl.getUniformLocation(program, 'uView');
        uLightDir = gl.getUniformLocation(program, 'uLightDir');

        gl.uniform3f(uLightDir, -0.5, 0.8, 0.6);
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LESS);
        gl.clearColor(0.96, 0.95, 0.92, 1.0);

        posBuf = gl.createBuffer();
        nrmBuf = gl.createBuffer();
        colorBuf = gl.createBuffer();
        idxBuf = gl.createBuffer();

        gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);

        gl.bindBuffer(gl.ARRAY_BUFFER, nrmBuf);
        gl.enableVertexAttribArray(aNormal);
        gl.vertexAttribPointer(aNormal, 3, gl.FLOAT, false, 0, 0);

        gl.bindBuffer(gl.ARRAY_BUFFER, colorBuf);
        gl.enableVertexAttribArray(aColor);
        gl.vertexAttribPointer(aColor, 3, gl.FLOAT, false, 0, 0);
    }

    // --- 矩阵 ---
    function getPerspectiveMatrix(fov, aspect, near, far) {
        var f = 1.0 / Math.tan(fov / 2);
        var nf = 1 / (near - far);
        return new Float32Array([
            f / aspect, 0, 0, 0,
            0, f, 0, 0,
            0, 0, (far + near) * nf, -1,
            0, 0, 2 * far * near * nf, 0
        ]);
    }

    function getViewMatrix(rx, ry, distance) {
        var cx = Math.cos(rx), sx = Math.sin(rx);
        var cy = Math.cos(ry), sy = Math.sin(ry);
        return new Float32Array([
            cy,      sx*sy,  -cx*sy,  0,
            0,       cx,      sx,     0,
            sy,     -sx*cy,   cx*cy,  0,
            0,       0,      -distance, 1
        ]);
    }

    var cssW, cssH;
    function resize() {
        let article = document.querySelector('article');
        let dpr = Math.min(window.devicePixelRatio || 1, 2);
        cssW = article.clientWidth;
        cssH = article.clientHeight;
        canvas.width = cssW * dpr;
        canvas.height = cssH * dpr;
        canvas.style.width = cssW + 'px';
        canvas.style.height = cssH + 'px';
        gl.viewport(0, 0, canvas.width, canvas.height);
    }
    window.addEventListener('resize', resize);

    function draw() {
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        if (totalIndices === 0) return;

        var distance = 3.0 / scale; 
        var proj = getPerspectiveMatrix(Math.PI / 4, cssW / cssH, 0.1, 100.0);
        var view = getViewMatrix(rotX, rotY, distance);

        gl.uniformMatrix4fv(uProj, false, proj);
        gl.uniformMatrix4fv(uView, false, view);
        gl.drawElements(gl.TRIANGLES, totalIndices, gl.UNSIGNED_SHORT, 0);
    }

    function animate() {
        draw();
        updateMarkers(); // 每帧同步标注位置
        requestAnimationFrame(animate);
    }

    // --- 交互 (重新校准拖拽方向) ---
    canvas.addEventListener('mousedown', function (e) {
        isDragging = true; lastX = e.clientX; lastY = e.clientY;
        canvas.style.cursor = 'grabbing';
    });
    window.addEventListener('mousemove', function (e) {
        if (!isDragging) return;
        var dx = e.clientX - lastX, dy = e.clientY - lastY;
        lastX = e.clientX; lastY = e.clientY;
    
        // 标准拖拽手感：
        // 鼠标向右拉，球体被向右拨动（所以经度逆向旋转）
        // 鼠标向下拉，球体向下转（纬度正向旋转）
        rotY += dx * 0.01 / scale**0.5 / 4.0;
        rotX += dy * 0.01 / scale**0.5 / 4.0;
    
        
        // 限制纬度，防止翻转到极点
        rotX = Math.max(-Math.PI / 2 + 0.05, Math.min(Math.PI / 2 - 0.05, rotX));
    });
    window.addEventListener('mouseup', function () { 
        isDragging = false; 
        canvas.style.cursor = 'grab';
    });
  
    canvas.addEventListener('wheel', function (e) {
        e.preventDefault();
        scale *= e.deltaY > 0 ? 0.9 : 1.1;
        scale = Math.max(0.5, Math.min(2.7, scale));
    }, { passive: false });
  
    // ==========================================
    // 2. 标注点渲染逻辑
    // ==========================================
    var markerContainer = document.getElementById('markers-container');
    var markerElements = [];

    function initMarkers() {
        zoos.forEach(function(zoo) {
            // 将经纬度转换为 3D 坐标（与 WebGL 中的球体坐标系一致）
			// let _zid = zoo[0]; //zoo.ID
			// let _lat = zoo[1]; //zoo.lat
			// let _lng = zoo[2]; //zoo.lng
			let _zid = zoo.ID
			let _lat = zoo.lat
			let _lng = zoo.lng
			
            var la = _lat * Math.PI / 180;
            var lo = _lng * Math.PI / 180;
            var cl = Math.cos(la);
            var pos3D = {
                x: cl * Math.sin(lo),
                y: Math.sin(la),
                z: cl * Math.cos(lo)
            };

            var el = document.createElement('div');
            el.className = 'marker hidden';

            var btn = document.createElement('button');
            btn.className = 'marker-btn';
            btn.innerHTML = '●';
            // 【htmx 核心】让 htmx 发起请求并渲染弹窗
            btn.setAttribute('hx-get', '/get-zoo-details?zooId=' + _zid);
            btn.setAttribute('hx-target', '#popup-container');
            btn.setAttribute('hx-swap', 'innerHTML');

            el.appendChild(btn);
            markerContainer.appendChild(el);
            markerElements.push({ el: el, pos3D: pos3D });
        });

    htmx.process(markerContainer); // 激活动态插入的 htmx 属性
    }
  
    function updateMarkers() {
        var cx = Math.cos(rotX), sx = Math.sin(rotX);
        var cy = Math.cos(rotY), sy = Math.sin(rotY);
        var distance = 3.0 / scale;
        markerElements.forEach(function(item) {
            var p = item.pos3D;

            // 1. 计算点在相机坐标系下的位置
            var x1 = p.x * cy + p.z * sy;
            var z1 = -p.x * sy + p.z * cy;
            var y1 = p.y;
            var x2 = x1;
            var y2 = y1 * cx - z1 * sx;
            var z2 = y1 * sx + z1 * cx; 

            // 2. 背面剔除：如果点在球体背面，则隐藏
            if (z2 < -0.1) {
                item.el.classList.add('hidden');
                return;
            } else {
                item.el.classList.remove('hidden');
            }

            // 3. 透视投影计算屏幕坐标
            var cameraZ = distance - z2; 
            var f = 1.0 / Math.tan(Math.PI / 8); // 对应 FOV=45度
            var screenX = (x2 * f / (cssW / cssH) / cameraZ) * (cssW / 2) + (cssW / 2);
            var screenY = (-y2 * f / cameraZ) * (cssH / 2) + (cssH / 2);

            // 4. 应用位置，并根据缩放调整大小
            item.el.style.left = screenX + 'px';
            item.el.style.top = screenY + 'px';
            var scaleSize = Math.max(0.6, Math.min(1.5, scale * 0.8));
            item.el.style.transform = 'translate(-50%, -100%) scale(' + scaleSize + ')';
        });
    }
  
    // =====================================================================
    // --- 核心数据加载与坐标转换修正 ---
    // =====================================================================
  
    async function loadExternalData() {

        try {
            var response = await fetch('./resource/h3_l2.json');
            if (!response.ok) throw new Error('HTTP ' + response.status);

            var jsonData = await response.json();
            var positions = [];
            var normals = [];
            var colors = [];
            var indices = [];
            var vertexOffset = 0;
            var renderCount = 0;
      
            let palette = {};
            for (const p of jsonData.palette) {
                palette[p.id] = p.color;
            }
            let items = jsonData.h3;

            for (const item of items) {
                var cellId = item[0];
                var color = palette[item[3]] || [0.5, 0.5, 0.5];

                // 修复：H3 地图通常将经度向右递增作为 X 轴正向。
                // 但 WebGL 默认 X 轴向右，如果我们使用 sin(lng)，东经会跑到左边。
                // 这里把 Z 轴改为 cos(lng)，X 轴改为 sin(lng)，确保东半球在右边。
                var boundary = h3.cellToBoundary(cellId);
                if (!boundary || boundary.length < 3) continue;

                var verts = [];
                for (var k = 0; k < boundary.length; k++) {
                    var la = boundary[k][0] * Math.PI / 180;
                    var lo = boundary[k][1] * Math.PI / 180;
                    var cl = Math.cos(la);
                    // 核心修正：X = cos(lat)*sin(lng), Z = cos(lat)*cos(lng)
                    // 这样就能确保东经90度在右边，西经90度在左边
                    verts.push([cl * Math.sin(lo), Math.sin(la), cl * Math.cos(lo)]);
                }

                var cx = 0, cy = 0, cz = 0;
                for (var m = 0; m < verts.length; m++) {
                    cx += verts[m][0]; cy += verts[m][1]; cz += verts[m][2];
                }
                var len = Math.hypot(cx, cy, cz);
                var center = [cx / len, cy / len, cz / len];

                // 写入中心点
                positions.push(center[0], center[1], center[2]);
                normals.push(center[0], center[1], center[2]);
                colors.push(color[0], color[1], color[2]);

                // 写入边界点
                for (var n = 0; n < verts.length; n++) {
                    positions.push(verts[n][0], verts[n][1], verts[n][2]);
                    normals.push(center[0], center[1], center[2]);
                    colors.push(color[0], color[1], color[2]);
                }

                // 写入索引
                var cnt = verts.length;
                for (var q = 0; q < cnt; q++) {
                    indices.push(vertexOffset);
                    indices.push(vertexOffset + 1 + q);
                    indices.push(vertexOffset + 1 + ((q + 1) % cnt));
                }
                vertexOffset += cnt + 1;
                renderCount++;
            }

            // 上传到 GPU
            gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(positions), gl.STATIC_DRAW);

            gl.bindBuffer(gl.ARRAY_BUFFER, nrmBuf);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);

            gl.bindBuffer(gl.ARRAY_BUFFER, colorBuf);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(colors), gl.STATIC_DRAW);

            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
            gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

            totalIndices = indices.length;

    } catch (err) {
            console.error(err);
        }
    }

    // --- 启动 ---
    initGL();
    resize();
    loadExternalData();
    initMarkers(); // 初始化点位标注
    animate();
}