const DEFAULTS={theme:"mono",modules:{clock:true,search:true,shortcuts:true,notes:false,status:false},engine:"https://duckduckgo.com/?q=",shortcuts:[{name:"GitHub",url:"https://github.com"},{name:"YouTube",url:"https://youtube.com"},{name:"Reddit",url:"https://reddit.com"},{name:"Projects",url:"https://github.com/CraftyRobott"}],note:""};
const $=s=>document.querySelector(s);
const initLogo=()=>{
 const canvas=$('#app-3d');if(!canvas)return;
    const gl = canvas.getContext('webgl', {
        alpha: true,
        antialias: false,
        depth: true,
        powerPreference: 'low-power'
    }) || canvas.getContext('experimental-webgl');
    if (!gl) {
        canvas.remove();
        return;
    }

    const vertexShader = `
        attribute vec3 aPos;
        attribute vec3 aNormal;
        uniform mat4 uProjection;
        uniform mat4 uModelView;
        varying vec3 vNormal;
        void main() {
            vNormal = mat3(uModelView) * aNormal;
            gl_Position = uProjection * uModelView * vec4(aPos, 1.0);
        }
    `;

    const fragmentShader = `
        precision mediump float;
        varying vec3 vNormal;
        uniform vec3 uShadowColor;
        uniform vec3 uHighlightColor;
        void main() {
            vec3 n = normalize(vNormal);
            vec3 lightDir = normalize(vec3(0.5, 1.0, 1.0));
            float diff = max(dot(n, lightDir), 0.0);
            vec2 pos = floor(gl_FragCoord.xy);
            float dither = mod(pos.x + pos.y, 2.0);
            float stepDiff = step(0.5, diff + (dither * 0.3 - 0.15));
            gl_FragColor = vec4(mix(uShadowColor, uHighlightColor, stepDiff), 1.0);
        }
    `;

    const compileShader = (type, source) => {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        return shader;
    };

    const program = gl.createProgram();
    gl.attachShader(program, compileShader(gl.VERTEX_SHADER, vertexShader));
    gl.attachShader(program, compileShader(gl.FRAGMENT_SHADER, fragmentShader));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        canvas.remove();
        return;
    }
    gl.useProgram(program);

    /* Four 0.5 x 6 x 0.5 bars, rotated 45 degrees apart (flat-shaded,
       pre-rotated on the CPU so we only need one matrix per frame). */
    const buildGeometry = () => {
        const hx = 0.25, hy = 3, hz = 0.25;
        const faces = [
            { n: [1, 0, 0], v: [[hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz], [hx, -hy, hz]] },
            { n: [-1, 0, 0], v: [[-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz], [-hx, -hy, -hz]] },
            { n: [0, 1, 0], v: [[-hx, hy, -hz], [-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz]] },
            { n: [0, -1, 0], v: [[-hx, -hy, hz], [-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz]] },
            { n: [0, 0, 1], v: [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]] },
            { n: [0, 0, -1], v: [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]] }
        ];
        // two triangles per quad: 0,1,2 / 0,2,3
        const order = [0, 1, 2, 0, 2, 3];
        const verts = [];

        for (let i = 0; i < 4; i++) {
            const a = (Math.PI / 4) * i;
            const c = Math.cos(a), s = Math.sin(a);
            const rot = (p) => [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]];

            for (const face of faces) {
                const n = rot(face.n);
                for (const idx of order) {
                    const p = rot(face.v[idx]);
                    verts.push(p[0], p[1], p[2], n[0], n[1], n[2]);
                }
            }
        }
        return new Float32Array(verts);
    };

    const geometry = buildGeometry();
    const vertexCount = geometry.length / 6;

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, geometry, gl.STATIC_DRAW);

    const aPos = gl.getAttribLocation(program, 'aPos');
    const aNormal = gl.getAttribLocation(program, 'aNormal');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(aNormal);
    gl.vertexAttribPointer(aNormal, 3, gl.FLOAT, false, 24, 12);

    const uProjection = gl.getUniformLocation(program, 'uProjection');
    const uModelView = gl.getUniformLocation(program, 'uModelView');
    const uShadowColor = gl.getUniformLocation(program, 'uShadowColor');
    const uHighlightColor = gl.getUniformLocation(program, 'uHighlightColor');

    let targetShadow = [0.28, 0.28, 0.28];
    let targetHighlight = [0.96, 0.96, 0.96];

    // Fixed low-res buffer, upscaled with image-rendering: pixelated so
    // the checkerboard dither stays chunky (same trick as before).
    // The display size goes through --logo-size so CSS can shrink it
    // on short screens.
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = 64 * dpr;
    canvas.height = 64 * dpr;
    canvas.style.width = '96px'; canvas.style.height = '96px';
    gl.viewport(0, 0, canvas.width, canvas.height);

    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);

    // 45 degree perspective, camera at z = 10 (matches the old scene)
    const fov = Math.PI / 4;
    const near = 0.1, far = 100;
    const f = 1 / Math.tan(fov / 2);
    const nf = 1 / (near - far);
    const projection = new Float32Array([
        f, 0, 0, 0,
        0, f, 0, 0,
        0, 0, (far + near) * nf, -1,
        0, 0, 2 * far * near * nf, 0
    ]);
    gl.uniformMatrix4fv(uProjection, false, projection);

    const speedX = 0.0003;
    const speedY = 0.0005;
    const rotationAnchor = Date.now();

    const modelView = new Float32Array(16);
    let running = true;

    const draw = () => {
        const scale = 1;

        // Continuous rotation physics: continues smoothly where it left off across tabs
        const totalElapsed = (Date.now() - rotationAnchor);
        const rx = (totalElapsed * speedX) % (Math.PI * 2);
        const ry = (totalElapsed * speedY) % (Math.PI * 2);
        const sa = Math.sin(rx), ca = Math.cos(rx);
        const sb = Math.sin(ry), cb = Math.cos(ry);

        // column-major Rx * Ry, scaled, translated to z = -10 (view)
        modelView.set([
            cb * scale, sa * sb * scale, -ca * sb * scale, 0,
            0, ca * scale, sa * scale, 0,
            sb * scale, -sa * cb * scale, ca * cb * scale, 0,
            0, 0, -10, 1
        ]);

        gl.uniform3f(uShadowColor, targetShadow[0], targetShadow[1], targetShadow[2]);
        gl.uniform3f(uHighlightColor, targetHighlight[0], targetHighlight[1], targetHighlight[2]);

        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix4fv(uModelView, false, modelView);
        gl.drawArrays(gl.TRIANGLES, 0, vertexCount);
    };

    // Render frame 1 immediately and synchronously so canvas is ready before first paint
    draw();

    const loop = () => {
        if (!running) return;
        draw();
        requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);

    document.addEventListener('visibilitychange', () => {
        const wasPaused = !running;
        running = !document.hidden;
        if (wasPaused && running) requestAnimationFrame(loop);
    });
};
async function load(){const saved=await chrome.storage.local.get("settings");return {...DEFAULTS,...(saved.settings||{}),modules:{...DEFAULTS.modules,...(saved.settings?.modules||{})}}}
function apply(settings){document.documentElement.dataset.theme=settings.theme;document.querySelectorAll("[data-module]").forEach(el=>el.hidden=settings.modules[el.dataset.module]===false);$("#notes").value=settings.note||"";renderShortcuts(settings.shortcuts||[])}
function renderShortcuts(items){const root=$("#shortcuts");root.replaceChildren();items.forEach(item=>{try{const a=document.createElement("a");a.className="quick-link";a.href=item.url;a.textContent=item.name;a.title=item.url;root.append(a)}catch{}})}
function tick(){const d=new Date();$("#clock").textContent=d.toLocaleTimeString([], {hour:"2-digit",minute:"2-digit",hour12:false});$("#date").textContent=d.toLocaleDateString([], {weekday:"long",year:"numeric",month:"long",day:"numeric"})}
(async()=>{initLogo();let settings=await load();apply(settings);tick();setInterval(tick,1000);$("#search-form").addEventListener("submit",e=>{e.preventDefault();const q=$("#search-input").value.trim();if(q)location.href=settings.engine+encodeURIComponent(q)});$("#settings-open").addEventListener("click",()=>chrome.runtime.openOptionsPage());$("#notes").addEventListener("input",async e=>{settings.note=e.target.value;await chrome.storage.local.set({settings})});$("#search-input").focus()})();