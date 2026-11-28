import React, { useState, useEffect, useRef } from 'react';
import { ArrowUpRight, Phone, MapPin, ShieldCheck, Wrench, Flame, Sparkles, RotateCcw } from 'lucide-react';

// ============================================================================
// 1. CANVAS DE SOLDA INTERATIVA PERSISTENTE (CLIQUE/ARRASTE PARA SOLDAR)
// ============================================================================
function InteractiveWeldCanvas({ clearTrigger }) {
  const staticCanvasRef = useRef(null);
  const dynamicCanvasRef = useRef(null);
  const isDrawingRef = useRef(false);
  const lastPosRef = useRef(null);
  const sparksRef = useRef([]);
  const animationFrameRef = useRef(null);

  // Ajusta resolução dos canvas
  useEffect(() => {
    const resize = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;

      [staticCanvasRef.current, dynamicCanvasRef.current].forEach((canvas) => {
        if (!canvas) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = width * dpr;
        canvas.height = height * dpr;
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        const ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);
      });
    };

    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  // Limpa marcas de solda quando acionado
  useEffect(() => {
    if (clearTrigger === 0) return;
    const canvas = staticCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }, [clearTrigger]);

  // Loop de faíscas e brilho do arco elétrico
  useEffect(() => {
    const dynCanvas = dynamicCanvasRef.current;
    if (!dynCanvas) return;
    const ctx = dynCanvas.getContext('2d');

    const render = () => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      // Atualiza e desenha faíscas ativas
      for (let i = sparksRef.current.length - 1; i >= 0; i--) {
        const s = sparksRef.current[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.28; // Gravidade
        s.vx *= 0.985;
        s.life -= s.decay;

        if (s.life <= 0) {
          sparksRef.current.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x - s.vx * 2.4, s.y - s.vy * 2.4);
        ctx.lineWidth = s.size;
        ctx.lineCap = 'round';

        // Temperatura: Branco núcleo -> Laranja intenso -> Brasa escura
        if (s.life > 0.7) {
          ctx.strokeStyle = `rgba(255, 250, 235, ${s.life})`;
          ctx.shadowColor = '#FF6B00';
          ctx.shadowBlur = 10;
        } else if (s.life > 0.35) {
          ctx.strokeStyle = `rgba(255, 95, 0, ${s.life})`;
          ctx.shadowColor = '#FF4500';
          ctx.shadowBlur = 6;
        } else {
          ctx.strokeStyle = `rgba(210, 45, 0, ${s.life * 0.8})`;
        }

        ctx.stroke();
        ctx.restore();
      }

      // Brilho ativo na ponta do eletrodo enquanto solda
      if (isDrawingRef.current && lastPosRef.current) {
        const { x, y } = lastPosRef.current;
        const grad = ctx.createRadialGradient(x, y, 0, x, y, 65);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
        grad.addColorStop(0.18, 'rgba(255, 130, 30, 0.65)');
        grad.addColorStop(0.5, 'rgba(255, 70, 0, 0.18)');
        grad.addColorStop(1, 'rgba(255, 70, 0, 0)');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, 65, 0, Math.PI * 2);
        ctx.fill();
      }

      animationFrameRef.current = requestAnimationFrame(render);
    };

    animationFrameRef.current = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animationFrameRef.current);
  }, []);

  // Grava cordão de solda e zona afetada pelo calor no canvas estático
  const depositWeldBead = (x1, y1, x2, y2) => {
    const canvas = staticCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const dist = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.max(1, Math.floor(dist / 3));

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = x1 + (x2 - x1) * t;
      const y = y1 + (y2 - y1) * t;

      // 1. Zona termicamente afetada (aura escura/âmbar queimado no metal)
      const heatGrad = ctx.createRadialGradient(x, y, 1, x, y, 16);
      heatGrad.addColorStop(0, 'rgba(255, 85, 0, 0.12)');
      heatGrad.addColorStop(0.6, 'rgba(120, 35, 5, 0.05)');
      heatGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = heatGrad;
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, Math.PI * 2);
      ctx.fill();

      // 2. Escama do cordão de solda (textura metálica)
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(y2 - y1, x2 - x1));
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.2, 2.1, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 110, 35, 0.35)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 180, 120, 0.25)';
      ctx.lineWidth = 0.7;
      ctx.stroke();
      ctx.restore();
    }
  };

  const spawnSparks = (x, y, count = 14) => {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.5 + Math.random() * 6.5;
      sparksRef.current.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.5,
        size: 1 + Math.random() * 1.8,
        life: 0.75 + Math.random() * 0.25,
        decay: 0.018 + Math.random() * 0.022,
      });
    }
  };

  useEffect(() => {
    const isInteractiveElement = (target) => {
      if (!target) return false;
      return Boolean(
        target.closest('button, a, input, select, textarea, [data-no-weld="true"]')
      );
    };

    const handlePointerDown = (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (isInteractiveElement(e.target)) return;

      isDrawingRef.current = true;
      lastPosRef.current = { x: e.clientX, y: e.clientY };
      depositWeldBead(e.clientX, e.clientY, e.clientX + 0.5, e.clientY + 0.5);
      spawnSparks(e.clientX, e.clientY, 24);
    };

    const handlePointerMove = (e) => {
      if (!isDrawingRef.current || !lastPosRef.current) return;
      const current = { x: e.clientX, y: e.clientY };
      depositWeldBead(lastPosRef.current.x, lastPosRef.current.y, current.x, current.y);
      spawnSparks(current.x, current.y, 6);
      lastPosRef.current = current;
    };

    const handlePointerUp = () => {
      isDrawingRef.current = false;
      lastPosRef.current = null;
    };

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none z-10 overflow-hidden">
      <canvas ref={staticCanvasRef} className="absolute inset-0" />
      <canvas ref={dynamicCanvasRef} className="absolute inset-0" />
    </div>
  );
}

// ============================================================================
// 2. ILUSTRAÇÃO VETORIAL TÉCNICA DO SOLDADOR (ALTA PRECISÃO)
// ============================================================================
function MasterWelderArtwork() {
  return (
    <div className="relative w-full max-w-[540px] mx-auto select-none">
      {/* Halo atmosférico laranja */}
      <div
        className="absolute -inset-6 rounded-full opacity-25 blur-3xl pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 68% 64%, #FF5500 0%, rgba(255,85,0,0.15) 45%, transparent 72%)',
        }}
      />

      <svg
        viewBox="0 0 600 620"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-auto relative z-10 drop-shadow-[0_20px_50px_rgba(0,0,0,0.9)]"
      >
        <defs>
          {/* Gradiente metálico do aço */}
          <linearGradient id="steelGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#26262B" />
            <stop offset="50%" stopColor="#141417" />
            <stop offset="100%" stopColor="#0A0A0C" />
          </linearGradient>

          {/* Gradiente laranja incandescente */}
          <linearGradient id="weldOrange" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFB800" />
            <stop offset="45%" stopColor="#FF5500" />
            <stop offset="100%" stopColor="#992200" />
          </linearGradient>

          {/* Reflexo do visor de escurecimento automático */}
          <linearGradient id="visorReflex" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1E3A2F" />
            <stop offset="40%" stopColor="#FF5500" stopOpacity="0.65" />
            <stop offset="70%" stopColor="#FFB800" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#0D1914" />
          </linearGradient>

          {/* Padrão de hachura industrial */}
          <pattern id="hatchPattern" width="8" height="8" patternTransform="rotate(45 0 0)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="8" stroke="#FF5500" strokeWidth="0.7" strokeOpacity="0.18" />
          </pattern>

          {/* Glow intenso do arco elétrico */}
          <radialGradient id="arcFlare" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
            <stop offset="22%" stopColor="#FFE699" stopOpacity="0.95" />
            <stop offset="48%" stopColor="#FF5500" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#FF5500" stopOpacity="0" />
          </radialGradient>

          <filter id="strongGlow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="8" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Retícula de desenho técnico ao fundo */}
        <g opacity="0.22" stroke="#52525B" strokeWidth="0.75">
          <circle cx="310" cy="300" r="245" strokeDasharray="4 6" />
          <circle cx="310" cy="300" r="195" strokeDasharray="2 4" />
          <line x1="45" y1="300" x2="575" y2="300" />
          <line x1="310" y1="40" x2="310" y2="565" />
          {/* Marcas de cota técnica */}
          <path d="M90 110 H120 M90 110 V140" stroke="#FF5500" strokeWidth="1.5" />
          <path d="M530 110 H500 M530 110 V140" stroke="#FF5500" strokeWidth="1.5" />
          <path d="M90 510 H120 M90 510 V480" stroke="#FF5500" strokeWidth="1.5" />
          <path d="M530 510 H500 M530 510 V480" stroke="#FF5500" strokeWidth="1.5" />
        </g>

        {/* BANCADA E VIGA PERFIL "I" EM PERSPECTIVA ISOMÉTRICA */}
        <g id="steel-beam">
          {/* Base da bancada */}
          <polygon points="80,530 520,475 565,505 125,565" fill="#0D0D10" stroke="#27272A" strokeWidth="1.5" />
          <polygon points="80,530 520,475 565,505 125,565" fill="url(#hatchPattern)" />

          {/* Viga I Metálica */}
          <polygon points="220,490 485,442 515,456 250,506" fill="url(#steelGrad)" stroke="#3F3F46" strokeWidth="1.5" />
          <polygon points="236,498 498,450 498,478 236,526" fill="#121215" stroke="#27272A" strokeWidth="1.2" />
          <polygon points="215,522 482,474 515,488 248,538" fill="url(#steelGrad)" stroke="#52525B" strokeWidth="1.5" />

          {/* Cordão de solda já depositado na junção da viga */}
          <g stroke="#FF6B00" strokeWidth="2.2" strokeLinecap="round">
            <path d="M275 496 C280 492, 286 492, 290 495" />
            <path d="M288 494 C293 490, 299 490, 303 493" />
            <path d="M301 492 C306 488, 312 488, 316 491" />
            <path d="M314 489 C319 485, 325 485, 329 488" />
            <path d="M327 487 C332 483, 338 483, 342 486" />
            <path d="M340 485 C345 481, 351 481, 355 484" />
            <path d="M353 482 C358 478, 364 478, 368 481" filter="url(#strongGlow)" />
          </g>
        </g>

        {/* CORPO DO SOLDADOR (AVENTAL DE RASPA E OMBROS) */}
        <g id="welder-body">
          {/* Silhueta do tronco */}
          <path
            d="M125 485 C122 395, 138 310, 178 265 C202 238, 245 232, 295 245 C335 256, 368 288, 385 335 L402 475 L125 485 Z"
            fill="url(#steelGrad)"
            stroke="#3F3F46"
            strokeWidth="2"
          />
          {/* Textura de couro/raspa no avental */}
          <path
            d="M165 290 L330 305 L345 478 L155 482 Z"
            fill="#101013"
            stroke="#FF5500"
            strokeWidth="1.2"
            strokeOpacity="0.45"
          />
          <path d="M165 290 L330 305 L345 478 L155 482 Z" fill="url(#hatchPattern)" />

          {/* Alças do avental e rebites */}
          <path d="M192 252 L212 315" stroke="#FF5500" strokeWidth="3" strokeLinecap="round" />
          <path d="M302 256 L292 312" stroke="#FF5500" strokeWidth="3" strokeLinecap="round" />
          <circle cx="212" cy="315" r="3.5" fill="#F5F5F7" />
          <circle cx="292" cy="312" r="3.5" fill="#F5F5F7" />

          {/* Dobras da jaqueta no ombro esquerdo */}
          <path d="M148 318 C168 332, 185 352, 192 375" stroke="#52525B" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M138 355 C158 368, 175 385, 182 405" stroke="#3F3F46" strokeWidth="1.5" strokeLinecap="round" />
        </g>

        {/* MÁSCARA DE SOLDA ARTICULADA (DETALHAMENTO PROFUNDO) */}
        <g id="welding-helmet">
          {/* Casco principal da máscara */}
          <path
            d="M210 112 C212 72, 252 52, 296 58 C338 64, 362 96, 358 144 L348 228 C345 252, 322 272, 294 276 L248 274 C224 270, 208 248, 206 220 L210 112 Z"
            fill="#121215"
            stroke="#F5F5F7"
            strokeWidth="2.2"
          />

          {/* Vincos aerodinâmicos e estruturais do casco */}
          <path
            d="M232 74 C264 68, 304 72, 334 94"
            stroke="#FF5500"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M222 108 L244 128 M348 112 L328 130"
            stroke="#52525B"
            strokeWidth="1.5"
          />

          {/* Mecanismo lateral da catraca */}
          <circle cx="214" cy="168" r="14" fill="#18181B" stroke="#FF5500" strokeWidth="2" />
          <circle cx="214" cy="168" r="5" fill="#F5F5F7" />
          <path d="M214 150 V156 M214 180 V186 M196 168 H202 M226 168 H232" stroke="#FF5500" strokeWidth="1.5" />

          {/* Moldura do visor de escurecimento automático */}
          <path
            d="M244 134 L344 138 C348 138, 350 142, 349 146 L343 192 C342 196, 338 199, 334 199 L242 194 C238 194, 235 190, 236 186 L239 140 C239 136, 241 134, 244 134 Z"
            fill="#09090B"
            stroke="#FF5500"
            strokeWidth="2.5"
          />

          {/* Lente com reflexo do arco elétrico */}
          <path
            d="M249 141 L339 144 L334 191 L246 187 Z"
            fill="url(#visorReflex)"
          />
          {/* Brilho especular diagonal na lente */}
          <path d="M262 143 L284 188 L296 188 L274 143 Z" fill="#FFFFFF" fillOpacity="0.28" />
          <path d="M304 144 L318 190 L323 190 L309 144 Z" fill="#FFFFFF" fillOpacity="0.16" />

          {/* Dutos de ventilação inferiores da máscara */}
          <g stroke="#FF5500" strokeWidth="1.8" strokeLinecap="round">
            <line x1="256" y1="222" x2="326" y2="225" />
            <line x1="260" y1="234" x2="322" y2="237" />
            <line x1="266" y1="246" x2="316" y2="249" />
          </g>
        </g>

        {/* BRAÇOS, LUVAS DE RASPA E ALICATE PORTA-ELETRODO */}
        <g id="welder-arms-and-torch">
          {/* Braço de apoio (esquerdo) */}
          <path
            d="M158 312 C142 365, 165 415, 224 418 L276 412 L272 384 L216 384 C192 382, 186 355, 194 322"
            fill="#16161A"
            stroke="#52525B"
            strokeWidth="1.8"
          />

          {/* Braço principal (direito) segurando o alicate */}
          <path
            d="M335 304 C372 332, 384 378, 355 408 L308 418 L298 388 L334 378 C346 364, 336 338, 314 322"
            fill="#1A1A1F"
            stroke="#F5F5F7"
            strokeWidth="1.8"
          />

          {/* Luva de raspa reforçada */}
          <path
            d="M262 382 L316 376 C326 376, 332 384, 330 394 L324 422 C322 430, 314 434, 304 432 L258 424 Z"
            fill="#1F1916"
            stroke="#FF5500"
            strokeWidth="2"
          />
          {/* Costuras da luva */}
          <path d="M276 382 L274 426 M294 380 L292 429" stroke="#FF5500" strokeWidth="1" strokeDasharray="3 3" />

          {/* Cabo de força pesado */}
          <path
            d="M274 424 C252 465, 212 515, 165 568"
            stroke="#18181B"
            strokeWidth="9"
            strokeLinecap="round"
          />
          <path
            d="M274 424 C252 465, 212 515, 165 568"
            stroke="#FF5500"
            strokeWidth="1.5"
            strokeDasharray="10 8"
            strokeLinecap="round"
          />

          {/* Alicate Porta-Eletrodo */}
          <path
            d="M296 398 L348 384 L356 396 L302 414 Z"
            fill="#FF5500"
            stroke="#F5F5F7"
            strokeWidth="1.2"
          />
          {/* Mandíbula de cobre do porta-eletrodo */}
          <polygon points="348,384 366,380 370,393 354,397" fill="#D97706" stroke="#F5F5F7" strokeWidth="1" />

          {/* Vareta do Eletrodo Revestido */}
          <line
            x1="364"
            y1="388"
            x2="386"
            y2="472"
            stroke="#A1A1AA"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          {/* Ponta incandescente do eletrodo */}
          <line
            x1="381"
            y1="454"
            x2="386"
            y2="472"
            stroke="#FFFFFF"
            strokeWidth="3.5"
            strokeLinecap="round"
            filter="url(#strongGlow)"
          />
        </g>

        {/* ARCO ELÉTRICO, FLARE ANAMÓRFICO E FAGULHAS VETORIAIS */}
        <g id="electric-arc">
          {/* Halo de luz */}
          <circle cx="386" cy="474" r="78" fill="url(#arcFlare)" />

          {/* Flare horizontal anamórfico (estética cinema) */}
          <ellipse cx="386" cy="474" rx="115" ry="2.5" fill="#FFFFFF" opacity="0.85" filter="url(#strongGlow)" />
          <ellipse cx="386" cy="474" rx="65" ry="5" fill="#FF6B00" opacity="0.7" />
          <ellipse cx="386" cy="474" rx="3" ry="42" fill="#FFFFFF" opacity="0.75" />

          {/* Núcleo branco puro */}
          <circle cx="386" cy="474" r="6" fill="#FFFFFF" />

          {/* Trajetórias balísticas de fagulhas */}
          <g strokeLinecap="round" filter="url(#strongGlow)">
            <path d="M386 474 Q425 435 462 452" stroke="#FFB800" strokeWidth="2" />
            <path d="M386 474 Q438 462 485 495" stroke="#FF5500" strokeWidth="1.8" />
            <path d="M386 474 Q352 425 322 438" stroke="#FFD166" strokeWidth="1.6" />
            <path d="M386 474 Q412 415 435 392" stroke="#FF6B00" strokeWidth="1.5" />
            <path d="M386 474 Q360 442 336 468" stroke="#FF5500" strokeWidth="1.5" />
            <path d="M386 474 Q445 480 472 522" stroke="#FF4500" strokeWidth="1.3" />
          </g>

          {/* Partículas pontuais */}
          <circle cx="468" cy="455" r="2.2" fill="#FFF3B0" />
          <circle cx="492" cy="501" r="2" fill="#FF5500" />
          <circle cx="441" cy="386" r="1.8" fill="#FFB800" />
          <circle cx="316" cy="442" r="2" fill="#FFE699" />
          <circle cx="478" cy="528" r="1.6" fill="#FF5500" />
        </g>
      </svg>

      {/* Legenda técnica discreta abaixo da ilustração */}
      <div className="mt-3 flex items-center justify-between text-[11px] font-mono tracking-widest text-zinc-500 uppercase border-t border-zinc-800/80 pt-3">
        <span>FIG. 01 — ARCO ELÉTRICO / ELETRODO REVESTIDO</span>
        <span className="text-[#FF5500]">CLIQUE NA TELA PARA SOLDAR</span>
      </div>
    </div>
  );
}

// ============================================================================
// 3. DADOS DO PORTFÓLIO (BASEADOS EXCLUSIVAMENTE NO PANFLETO)
// ============================================================================
const ESPECIALIDADES = [
  {
    num: '01',
    titulo: 'Solda Estrutural e Reparos',
    descricao:
      'Recuperação de peças metálicas, reforço de estruturas, trincas em chassi, suportes industriais e soldagem de alta resistência.',
    tag: 'ELETRODO / MIG',
  },
  {
    num: '02',
    titulo: 'Portões, Grades e Segurança',
    descricao:
      'Fabricação, ajuste de trilhos, troca de roldanas, instalação de fechaduras e reforço estrutural em portões residenciais e comerciais.',
    tag: 'SOB MEDIDA',
  },
  {
    num: '03',
    titulo: 'Estruturas Metálicas e Coberturas',
    descricao:
      'Montagem de mezaninos, telhados metálicos, escadas, corrimãos e pergolados com acabamento limpo e alinhamento técnico.',
    tag: 'PROJETO E MONTAGEM',
  },
  {
    num: '04',
    titulo: 'Atendimento Móvel a Domicílio',
    descricao:
      'Equipamento completo levado diretamente até o local da obra ou residência, eliminando custos e transtornos de transporte de peças pesadas.',
    tag: 'NO LOCAL',
  },
];

// ============================================================================
// 4. APLICAÇÃO PRINCIPAL
// ============================================================================
export default function App() {
  const [clearWeldCount, setClearWeldCount] = useState(0);
  const [selectedService, setSelectedService] = useState('Solda Estrutural e Reparos');
  const [clientLocation, setClientLocation] = useState('');
  const [clientNotes, setClientNotes] = useState('');
  const [scrolled, setScrolled] = useState(false);

  const PHONE_DISPLAY = '(27) 99969-6278';
  const PHONE_RAW = '5527999696278';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Carrega fontes editoriais (Oswald + JetBrains Mono + Inter)
  useEffect(() => {
    const link = document.createElement('link');
    link.href =
      'https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600&family=JetBrains+Mono:wght@400;500;700&family=Oswald:wght@500;700&display=swap';
    link.rel = 'stylesheet';
    document.head.appendChild(link);
  }, []);

  const handleWhatsAppSubmit = (e) => {
    e.preventDefault();
    const lines = [
      `Olá, Luís Carlos! Vi seu site e gostaria de um orçamento.`,
      `• *Serviço:* ${selectedService}`,
      clientLocation.trim() ? `• *Local/Bairro:* ${clientLocation.trim()}` : null,
      clientNotes.trim() ? `• *Detalhes:* ${clientNotes.trim()}` : null,
    ].filter(Boolean);

    const url = `https://wa.me/${PHONE_RAW}?text=${encodeURIComponent(lines.join('\n'))}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div
      className="min-h-screen bg-[#070708] text-[#F5F5F7] relative selection:bg-[#FF5500] selection:text-white"
      style={{ fontFamily: "'Inter', sans-serif" }}
    >
      {/* Camada de Solda Interativa Persistente */}
      <InteractiveWeldCanvas clearTrigger={clearWeldCount} />

      {/* Botão flutuante discreto para limpar marcas de solda */}
      <button
        type="button"
        onClick={() => setClearWeldCount((c) => c + 1)}
        title="Limpar marcas de solda da tela"
        className="fixed bottom-5 left-5 z-30 flex items-center gap-2 px-3 py-1.5 bg-[#0D0D10]/90 hover:bg-[#18181D] border border-zinc-800 hover:border-[#FF5500]/60 text-zinc-400 hover:text-[#F5F5F7] text-[11px] font-mono uppercase tracking-wider transition-all backdrop-blur-md cursor-pointer"
      >
        <RotateCcw className="w-3.5 h-3.5 text-[#FF5500]" />
        <span>Limpar solda</span>
      </button>

      {/* ====================================================================
          CABEÇALHO MINIMALISTA FIXO
      ==================================================================== */}
      <header
        className={`fixed top-0 inset-x-0 z-30 transition-all duration-300 ${
          scrolled
            ? 'bg-[#070708]/90 backdrop-blur-md border-b border-zinc-900 py-3.5'
            : 'bg-transparent py-6'
        }`}
      >
        <div className="max-w-7xl mx-auto px-6 md:px-12 flex items-center justify-between">
          <a href="#topo" className="flex items-center gap-3 group">
            <span className="w-2.5 h-2.5 bg-[#FF5500] inline-block group-hover:scale-125 transition-transform" />
            <span
              className="text-lg md:text-xl font-bold tracking-wider uppercase text-[#F5F5F7]"
              style={{ fontFamily: "'Oswald', sans-serif" }}
            >
              Luís Carlos
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-8 text-xs font-mono uppercase tracking-widest text-zinc-400">
            <a href="#oficio" className="hover:text-[#F5F5F7] transition-colors">
              O Ofício
            </a>
            <a href="#especialidades" className="hover:text-[#F5F5F7] transition-colors">
              Especialidades
            </a>
            <a href="#chamado" className="hover:text-[#F5F5F7] transition-colors">
              Orçamento
            </a>
          </nav>

          <a
            href={`https://wa.me/${PHONE_RAW}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-4 py-2 bg-[#FF5500] hover:bg-[#FF6A1A] text-white text-xs font-mono font-bold uppercase tracking-wider transition-colors"
          >
            <Phone className="w-3.5 h-3.5" />
            <span>{PHONE_DISPLAY}</span>
          </a>
        </div>
      </header>

      {/* ====================================================================
          ABERTURA CINEMATOGRÁFICA (100VH)
      ==================================================================== */}
      <section
        id="topo"
        className="relative z-20 min-h-screen flex items-center pt-24 pb-16 border-b border-zinc-900"
      >
        {/* Linhas guias arquitetônicas verticais */}
        <div className="max-w-7xl mx-auto px-6 md:px-12 w-full">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
            {/* Coluna Esquerda: Tipografia Monumental */}
            <div className="lg:col-span-7 space-y-8">
              <div className="inline-flex items-center gap-3 text-xs font-mono uppercase tracking-[0.25em] text-[#FF5500]">
                <span className="w-8 h-[1px] bg-[#FF5500]" />
                <span>Soldador & Serralheiro</span>
              </div>

              <h1
                className="text-6xl sm:text-7xl md:text-8xl xl:text-[108px] font-bold uppercase leading-[0.9] tracking-tight text-[#F5F5F7]"
                style={{ fontFamily: "'Oswald', sans-serif" }}
              >
                LUÍS
                <br />
                <span className="text-[#FF5500]">CARLOS</span>
              </h1>

              <p className="max-w-xl text-base md:text-lg text-zinc-300 font-light leading-relaxed border-l-2 border-[#FF5500] pl-5">
                Serviços de solda e serralheria a domicílio. Precisão estrutural,
                acabamento limpo e atendimento direto no local da sua necessidade.
              </p>

              {/* Ações Principais */}
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <a
                  href="#chamado"
                  className="group inline-flex items-center gap-3 px-7 py-4 bg-[#FF5500] hover:bg-[#FF6A1A] text-white font-mono text-xs font-bold uppercase tracking-widest transition-all"
                >
                  <span>Solicitar Atendimento</span>
                  <ArrowUpRight className="w-4 h-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                </a>

                <a
                  href={`tel:+${PHONE_RAW}`}
                  className="inline-flex items-center gap-3 px-6 py-4 bg-transparent hover:bg-zinc-900 border border-zinc-700 text-[#F5F5F7] font-mono text-xs uppercase tracking-widest transition-colors"
                >
                  <Phone className="w-4 h-4 text-[#FF5500]" />
                  <span>{PHONE_DISPLAY}</span>
                </a>
              </div>

              {/* Especificações rápidas no rodapé da dobra */}
              <div className="grid grid-cols-3 gap-6 pt-8 border-t border-zinc-900 max-w-lg">
                <div>
                  <div className="text-[11px] font-mono text-zinc-500 uppercase">Modalidade</div>
                  <div className="text-sm font-medium text-[#F5F5F7] mt-1">A Domicílio</div>
                </div>
                <div>
                  <div className="text-[11px] font-mono text-zinc-500 uppercase">Contato Direto</div>
                  <div className="text-sm font-medium text-[#FF5500] mt-1">{PHONE_DISPLAY}</div>
                </div>
                <div>
                  <div className="text-[11px] font-mono text-zinc-500 uppercase">Interação</div>
                  <div className="text-sm font-medium text-zinc-300 mt-1">Clique & Solde</div>
                </div>
              </div>
            </div>

            {/* Coluna Direita: Ilustração Técnica do Soldador */}
            <div className="lg:col-span-5">
              <MasterWelderArtwork />
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          CAPÍTULO I — O OFÍCIO (REVELAÇÃO PROGRESSIVA)
      ==================================================================== */}
      <section
        id="oficio"
        className="relative z-20 py-24 md:py-32 border-b border-zinc-900 bg-[#09090B]/80"
      >
        <div className="max-w-7xl mx-auto px-6 md:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-4">
              <span className="text-xs font-mono uppercase tracking-[0.25em] text-[#FF5500] block mb-3">
                Capítulo I
              </span>
              <h2
                className="text-4xl md:text-5xl font-bold uppercase tracking-tight text-[#F5F5F7]"
                style={{ fontFamily: "'Oswald', sans-serif" }}
              >
                A Oficina Vai Até Você
              </h2>
            </div>

            <div className="lg:col-span-8 space-y-8">
              <p className="text-xl md:text-2xl text-zinc-200 font-light leading-relaxed">
                Transportar um portão empenado, uma grade rompida ou uma estrutura pesada
                até uma serralheria nem sempre é viável. O atendimento a domicílio resolve o
                problema na raiz, com avaliação técnica e execução direta no local.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-6 border-t border-zinc-800/80">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-[#FF5500] font-mono text-xs uppercase tracking-wider">
                    <MapPin className="w-4 h-4" />
                    <span>Deslocamento Rápido</span>
                  </div>
                  <p className="text-sm text-zinc-400 leading-relaxed">
                    Equipamento portátil de solda e corte pronto para atuar em residências,
                    comércios e obras.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-[#FF5500] font-mono text-xs uppercase tracking-wider">
                    <Flame className="w-4 h-4" />
                    <span>Fusão e Resistência</span>
                  </div>
                  <p className="text-sm text-zinc-400 leading-relaxed">
                    Cordões de solda dimensionados para suportar carga, tração e exposição
                    ao tempo sem abrir.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-[#FF5500] font-mono text-xs uppercase tracking-wider">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Acabamento Limpo</span>
                  </div>
                  <p className="text-sm text-zinc-400 leading-relaxed">
                    Desbaste, alinhamento e preparo de superfície para que o reparo fique
                    firme e visualmente discreto.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          CAPÍTULO II — ESPECIALIDADES (ÍNDICE NUMERADO ARQUITETÔNICO)
      ==================================================================== */}
      <section
        id="especialidades"
        className="relative z-20 py-24 md:py-32 border-b border-zinc-900"
      >
        <div className="max-w-7xl mx-auto px-6 md:px-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-16 gap-6">
            <div>
              <span className="text-xs font-mono uppercase tracking-[0.25em] text-[#FF5500] block mb-3">
                Capítulo II
              </span>
              <h2
                className="text-4xl md:text-5xl font-bold uppercase tracking-tight text-[#F5F5F7]"
                style={{ fontFamily: "'Oswald', sans-serif" }}
              >
                Especialidades Técnicas
              </h2>
            </div>
            <p className="text-xs font-mono uppercase tracking-widest text-zinc-400">
              Clique em um serviço para pré-selecionar no orçamento
            </p>
          </div>

          <div className="divide-y divide-zinc-800/90 border-y border-zinc-800/90">
            {ESPECIALIDADES.map((item) => {
              const isSelected = selectedService === item.titulo;
              return (
                <div
                  key={item.num}
                  onClick={() => {
                    setSelectedService(item.titulo);
                    document.getElementById('chamado')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  data-no-weld="true"
                  className={`group py-8 md:py-10 px-4 md:px-6 transition-all cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-6 ${
                    isSelected ? 'bg-[#FF5500]/[0.06]' : 'hover:bg-zinc-900/50'
                  }`}
                >
                  <div className="flex items-start md:items-center gap-6 md:gap-10">
                    <span
                      className={`text-2xl md:text-3xl font-mono font-bold transition-colors ${
                        isSelected
                          ? 'text-[#FF5500]'
                          : 'text-zinc-600 group-hover:text-[#FF5500]'
                      }`}
                    >
                      {item.num}
                    </span>

                    <div className="space-y-2 max-w-2xl">
                      <h3
                        className="text-2xl md:text-3xl font-bold uppercase tracking-wide text-[#F5F5F7] group-hover:text-[#FF5500] transition-colors"
                        style={{ fontFamily: "'Oswald', sans-serif" }}
                      >
                        {item.titulo}
                      </h3>
                      <p className="text-sm md:text-base text-zinc-400 leading-relaxed">
                        {item.descricao}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 self-end md:self-center shrink-0">
                    <span className="px-3 py-1 border border-zinc-700 text-[11px] font-mono uppercase tracking-widest text-zinc-300">
                      {item.tag}
                    </span>
                    <span className="w-10 h-10 border border-zinc-700 group-hover:border-[#FF5500] group-hover:bg-[#FF5500] flex items-center justify-center transition-colors">
                      <ArrowUpRight className="w-4 h-4 text-[#F5F5F7]" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ====================================================================
          CAPÍTULO III — CHAMADO TÉCNICO / ORÇAMENTO DIRETO
      ==================================================================== */}
      <section id="chamado" className="relative z-20 py-24 md:py-32 bg-[#09090B]/90">
        <div className="max-w-7xl mx-auto px-6 md:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            {/* Informações Diretas */}
            <div className="lg:col-span-5 space-y-6">
              <span className="text-xs font-mono uppercase tracking-[0.25em] text-[#FF5500] block">
                Capítulo III
              </span>
              <h2
                className="text-4xl md:text-5xl font-bold uppercase tracking-tight text-[#F5F5F7]"
                style={{ fontFamily: "'Oswald', sans-serif" }}
              >
                Fale Direto Com Luís Carlos
              </h2>
              <p className="text-zinc-400 leading-relaxed">
                Descreva o que precisa ser soldado, fabricado ou reparado. O pedido vai
                formatado direto para o WhatsApp para agilizar o orçamento.
              </p>

              <div className="pt-4 space-y-4 border-t border-zinc-800">
                <div>
                  <div className="text-[11px] font-mono uppercase tracking-widest text-zinc-500">
                    Telefone / WhatsApp
                  </div>
                  <a
                    href={`https://wa.me/${PHONE_RAW}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-2xl md:text-3xl font-mono font-bold text-[#FF5500] hover:underline mt-1 inline-block"
                  >
                    {PHONE_DISPLAY}
                  </a>
                </div>

                <div>
                  <div className="text-[11px] font-mono uppercase tracking-widest text-zinc-500">
                    Atuação
                  </div>
                  <div className="text-sm text-zinc-200 mt-1 flex items-center gap-2">
                    <Wrench className="w-4 h-4 text-[#FF5500]" />
                    <span>Serviços de solda e serralheria a domicílio</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Formulário de Triagem Rápida */}
            <div className="lg:col-span-7">
              <form
                onSubmit={handleWhatsAppSubmit}
                data-no-weld="true"
                className="bg-[#0D0D10] border border-zinc-800 p-6 md:p-10 space-y-6"
              >
                <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
                  <span className="text-xs font-mono uppercase tracking-widest text-zinc-400">
                    Ficha de Atendimento
                  </span>
                  <Sparkles className="w-4 h-4 text-[#FF5500]" />
                </div>

                {/* Tipo de Serviço */}
                <div className="space-y-2">
                  <label className="block text-xs font-mono uppercase tracking-wider text-zinc-300">
                    1. Tipo de Serviço
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {ESPECIALIDADES.map((esp) => (
                      <button
                        key={esp.num}
                        type="button"
                        onClick={() => setSelectedService(esp.titulo)}
                        className={`text-left px-4 py-3 border text-xs font-mono transition-all cursor-pointer ${
                          selectedService === esp.titulo
                            ? 'border-[#FF5500] bg-[#FF5500]/15 text-[#F5F5F7]'
                            : 'border-zinc-800 bg-[#08080A] text-zinc-400 hover:border-zinc-600'
                        }`}
                      >
                        <span className="text-[#FF5500] mr-2">{esp.num}.</span>
                        {esp.titulo}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Bairro / Cidade */}
                <div className="space-y-2">
                  <label
                    htmlFor="location"
                    className="block text-xs font-mono uppercase tracking-wider text-zinc-300"
                  >
                    2. Bairro ou Referência do Local
                  </label>
                  <input
                    id="location"
                    type="text"
                    value={clientLocation}
                    onChange={(e) => setClientLocation(e.target.value)}
                    placeholder="Ex: Vila Velha, Vitória, Serra, Cariacica..."
                    className="w-full px-4 py-3 bg-[#08080A] border border-zinc-800 focus:border-[#FF5500] focus:outline-none text-sm text-[#F5F5F7] placeholder:text-zinc-600"
                  />
                </div>

                {/* Detalhes */}
                <div className="space-y-2">
                  <label
                    htmlFor="notes"
                    className="block text-xs font-mono uppercase tracking-wider text-zinc-300"
                  >
                    3. O que precisa ser feito? (Opcional)
                  </label>
                  <textarea
                    id="notes"
                    rows={3}
                    value={clientNotes}
                    onChange={(e) => setClientNotes(e.target.value)}
                    placeholder="Ex: Dobradiça do portão soltou, preciso soldar no local..."
                    className="w-full px-4 py-3 bg-[#08080A] border border-zinc-800 focus:border-[#FF5500] focus:outline-none text-sm text-[#F5F5F7] placeholder:text-zinc-600 resize-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-4 px-6 bg-[#FF5500] hover:bg-[#FF6A1A] text-white font-mono text-xs font-bold uppercase tracking-[0.2em] transition-colors flex items-center justify-center gap-3 cursor-pointer"
                >
                  <span>Enviar Pedido no WhatsApp</span>
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          RODAPÉ OFICIAL (INFORMAÇÃO DO PANFLETO)
      ==================================================================== */}
      <footer className="relative z-20 py-10 border-t border-zinc-900 bg-[#050506]">
        <div className="max-w-7xl mx-auto px-6 md:px-12 flex flex-col md:flex-row items-center justify-between gap-4 text-xs font-mono text-zinc-400">
          <div className="flex items-center gap-3">
            <span className="w-2 h-2 bg-[#FF5500]" />
            <span className="text-[#F5F5F7] font-bold uppercase">
              Luís Carlos — Soldador e Serralheiro
            </span>
          </div>

          <div className="text-center text-zinc-300 uppercase tracking-wider">
            Serviços de solda e serralheria a domicílio
          </div>

          <a
            href={`https://wa.me/${PHONE_RAW}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#FF5500] hover:underline font-bold"
          >
            {PHONE_DISPLAY}
          </a>
        </div>
      </footer>
    </div>
  );
}