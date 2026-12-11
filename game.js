const { init, GameLoop, Sprite, SpriteSheet, initKeys, keyPressed } = kontra;
const { canvas, context } = init("game");
initKeys();

const SUELO_Y = 250;
const GRAVEDAD = 0.6;
const FUERZA_SALTO = -12;
const VELOCIDAD_INICIAL = 6;
const TAM_DINO = 60;
const PISO_DINO = SUELO_Y - TAM_DINO;

// Convierte un SVG en imagen
function svgToImage(svgString) {
  return new Promise((resolve) => {
    const img = new Image();
    const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.src = url;
  });
}

// Dibujo del dinosaurio
function getDinoSVG(patas) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60" viewBox="0 0 20 20" shape-rendering="crispEdges">
    <g fill="#535353">
      <rect x="9" y="0" width="10" height="6"/>
      <rect x="14" y="6" width="3" height="1"/>
      <rect x="6" y="6" width="8" height="9"/>
      <rect x="14" y="9" width="2" height="1"/>
      <rect x="0" y="7" width="1" height="5"/>
      <rect x="1" y="9" width="5" height="4"/>
      ${patas}
    </g>
    <rect x="11" y="1" width="1" height="1" fill="#f7f7f7"/>
  </svg>`;
}

const PATA_IZQ = '<rect x="6" y="15" width="1" height="5"/><rect x="7" y="19" width="1" height="1"/>';
const PATA_DER = '<rect x="11" y="15" width="1" height="5"/><rect x="12" y="19" width="1" height="1"/>';
const PATA_IZQ_ARRIBA = '<rect x="6" y="15" width="2" height="2"/>';
const PATA_DER_ARRIBA = '<rect x="11" y="15" width="2" height="2"/>';

// Dibujo del cactus
function getCactusSVG(alto) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="30" height="${alto}">
    <g fill="#2e7d32">
      <rect x="10" y="0" width="10" height="${alto}" rx="4"/>
      <rect x="0" y="${alto * 0.3}" width="6" height="${alto * 0.3}" rx="3"/>
      <rect x="0" y="${alto * 0.55}" width="12" height="6"/>
      <rect x="24" y="${alto * 0.15}" width="6" height="${alto * 0.3}" rx="3"/>
      <rect x="18" y="${alto * 0.4}" width="12" height="6"/>
    </g>
  </svg>`;
}

// Carga de imágenes y animaciones
async function cargarImagenes() {
  const svgsDino = [
    getDinoSVG(PATA_IZQ + PATA_DER_ARRIBA),
    getDinoSVG(PATA_IZQ_ARRIBA + PATA_DER),
    getDinoSVG(PATA_IZQ + PATA_DER),
  ];
  const imgsDino = await Promise.all(svgsDino.map(svgToImage));

  const hoja = document.createElement("canvas");
  hoja.width = TAM_DINO * 3;
  hoja.height = TAM_DINO;
  const hojaCtx = hoja.getContext("2d");
  imgsDino.forEach((img, i) => hojaCtx.drawImage(img, i * TAM_DINO, 0));

  const spriteSheet = SpriteSheet({
    image: hoja,
    frameWidth: TAM_DINO,
    frameHeight: TAM_DINO,
    animations: {
      correr: { frames: [0, 1], frameRate: 10 },
      saltar: { frames: [2], frameRate: 1 },
    },
  });

  const imgsCactus = await Promise.all([40, 52, 65].map((alto) => svgToImage(getCactusSVG(alto))));

  return { spriteSheet, imgsCactus };
}

// Estado del juego
let cactus, velocidad, puntos, tiempoParaCactus, estado;
let esperarSoltar = false;

// Colisiones
function hayChoque(a, b) {
  const margen = 10;
  return (
    a.x + margen < b.x + b.width &&
    a.x + a.width - margen > b.x &&
    a.y + margen < b.y + b.height &&
    a.y + a.height - margen > b.y
  );
}

// Suelo, puntos y pantalla de game over
function dibujarEscena() {
  context.fillStyle = "#535353";
  context.fillRect(0, SUELO_Y, canvas.width, 2);

  context.font = "20px monospace";
  context.textAlign = "right";
  context.fillText("Puntos: " + puntos, canvas.width - 20, 30);

  if (estado === "gameover") {
    context.textAlign = "center";
    context.font = "bold 32px monospace";
    context.fillText("GAME OVER", canvas.width / 2, 120);
    context.font = "18px monospace";
    context.fillText("Presiona ESPACIO para volver a jugar", canvas.width / 2, 155);
  }
}

// Juego
cargarImagenes().then(({ spriteSheet, imgsCactus }) => {
  const dino = Sprite({
    x: 60,
    y: PISO_DINO,
    animations: spriteSheet.animations,
    dy: 0,
    ddy: GRAVEDAD,
    enElSuelo: true,
  });

  function crearCactus() {
    const img = imgsCactus[Math.floor(Math.random() * imgsCactus.length)];
    cactus.push(Sprite({ x: canvas.width, y: SUELO_Y - img.height, image: img }));
  }

  function reiniciar() {
    cactus = [];
    velocidad = VELOCIDAD_INICIAL;
    puntos = 0;
    tiempoParaCactus = 0;
    estado = "jugando";
    dino.y = PISO_DINO;
    dino.dy = 0;
    dino.enElSuelo = true;
    dino.playAnimation("correr");
  }

  reiniciar();

  const loop = GameLoop({
    update() {
      if (estado === "gameover") {
        if (!keyPressed("space")) esperarSoltar = false;
        if (keyPressed("space") && !esperarSoltar) reiniciar();
        return;
      }

      // Salto
      if ((keyPressed("space") || keyPressed("arrowup")) && dino.enElSuelo) {
        dino.dy = FUERZA_SALTO;
        dino.enElSuelo = false;
        dino.playAnimation("saltar");
      }
      dino.update();

      if (dino.y >= PISO_DINO) {
        dino.y = PISO_DINO;
        dino.dy = 0;
        if (!dino.enElSuelo) dino.playAnimation("correr");
        dino.enElSuelo = true;
      }

      // Cactus
      tiempoParaCactus--;
      if (tiempoParaCactus <= 0) {
        crearCactus();
        tiempoParaCactus = 60 + Math.random() * 60;
      }

      cactus.forEach((c) => {
        c.x -= velocidad;
        if (hayChoque(dino, c)) {
          estado = "gameover";
          esperarSoltar = true;
          dino.playAnimation("saltar");
        }
      });
      cactus = cactus.filter((c) => c.x + c.width > 0);

      // Puntos y dificultad
      puntos++;
      velocidad += 0.002;
    },

    render() {
      dibujarEscena();
      cactus.forEach((c) => c.render());
      dino.render();
    },
  });

  loop.start();
});
