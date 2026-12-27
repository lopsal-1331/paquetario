// Libreta de muestra (se crea la primera vez): enseña cómo se escribe y los esquemas con fotos
window.EJEMPLO = {
  meta: { tapa: '#6d9a7c', 'tapa-dibujo': 'lunares', papel: 'puntos', 'color-papel': 'crema', tamano: 'a6', letra: 'Caveat', acento: '#ffe066' },
  paginas: [
`# Primera libreta
Una libreta de muestra para ver cómo funciona.

## Cómo se usa
- Pulsa una página para **escribir**
- Esc para terminar
- ← → o la esquina para pasar página
- N o «＋ Página» para añadir otra

> Todo se guarda solo, como texto,
> en tu carpeta de libretas.`,
`# Escribir a mano
## Listas
- una idea suelta
  - con sangría (Tab)
1. primer paso
2. segundo paso
-> y una consecuencia

## Tareas
[x] crear la libreta
[ ] llenar páginas
[ ] pegar fotos

==resaltado==, **negrita**, *cursiva*, ~~tachado~~

!! Lo importante, en un recuadro`,
`# Mi planta
![Pothos, día 1]({{planta}})
Riego cada 7–10 días, cuando la tierra esté seca.

## Notas
- luz indirecta
- no le gusta el frío
- ==abonar en primavera==

Una foto vertical se pone sola al lado del texto.`,
`# Excursión
![]({{paisaje}})
## Ruta
- salida a las 9:00
- 12 km, 600 m de desnivel
- comida en el mirador

-> Una foto apaisada va arriba, a lo ancho.`,
`# Recuerdos
![El mirador]({{paisaje}})
![Café]({{taza}})
![La planta]({{planta}})
Con varias fotos y poco texto: collage.`,
`{cornell}
? ¿Qué es la fotosíntesis?
Las plantas convierten la luz en energía química.
- necesitan CO₂ y agua
- liberan O₂
? ¿Dónde ocurre?
En los cloroplastos, gracias a la clorofila.
? ¿Para qué sirve?
Da azúcares a la planta y oxígeno al aire.
Resumen: la luz se convierte en azúcar dentro de los cloroplastos.`,
`{mosaico}
# Mosaico
![]({{paisaje}})
![]({{taza}})
![]({{planta}})
![]({{mapa}})
Con muchas fotos y algo de texto, el esquema «Mosaico» las coloca en filas, enteras, sin recortar.
Prueba otros con el botón ▦ de arriba.`,
``,
  ],
  imagenes: {
    paisaje: `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600"><rect width="800" height="600" fill="#bfe0ea"/><circle cx="610" cy="150" r="70" fill="#ffd166"/><path d="M0 420 L180 230 L300 360 L430 190 L620 400 L800 300 L800 600 L0 600Z" fill="#7aa58c"/><path d="M0 480 Q200 400 400 470 T800 450 L800 600 L0 600Z" fill="#4f7f63"/><path d="M430 190 L475 240 L450 250 L420 230 L395 245Z" fill="#fff" opacity=".85"/></svg>`,
    planta: `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800" viewBox="0 0 600 800"><rect width="600" height="800" fill="#f1e4d3"/><path d="M200 560 L400 560 L380 740 L220 740Z" fill="#c96f53"/><rect x="185" y="540" width="230" height="40" rx="8" fill="#b35d43"/><g fill="#5f9e6e"><ellipse cx="300" cy="380" rx="45" ry="110"/><ellipse cx="210" cy="430" rx="40" ry="95" transform="rotate(-35 210 430)"/><ellipse cx="390" cy="430" rx="40" ry="95" transform="rotate(35 390 430)"/><ellipse cx="170" cy="320" rx="35" ry="80" transform="rotate(-50 170 320)" fill="#7dbb8a"/><ellipse cx="430" cy="320" rx="35" ry="80" transform="rotate(50 430 320)" fill="#7dbb8a"/></g><path d="M300 540 L300 300" stroke="#3d6e4a" stroke-width="8"/></svg>`,
    taza: `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600"><rect width="600" height="600" fill="#f7d9c4"/><ellipse cx="300" cy="460" rx="190" ry="40" fill="#e8c2a6"/><path d="M170 260 L430 260 L410 440 Q300 480 190 440Z" fill="#fff"/><path d="M430 290 Q500 290 495 350 Q490 410 415 400" fill="none" stroke="#fff" stroke-width="22"/><ellipse cx="300" cy="262" rx="130" ry="24" fill="#7a4a32"/><path d="M260 210 Q240 170 270 140 M320 215 Q300 170 330 130" stroke="#c9a28a" stroke-width="10" fill="none" stroke-linecap="round"/></svg>`,
    mapa: `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600" viewBox="0 0 900 600"><rect width="900" height="600" fill="#f4ecd8"/><path d="M80 500 C200 380 260 460 380 330 S600 250 700 140" fill="none" stroke="#c96f53" stroke-width="10" stroke-dasharray="26 18" stroke-linecap="round"/><circle cx="80" cy="500" r="22" fill="#4f7cac"/><path d="M700 80 C670 80 655 110 670 135 L700 180 L730 135 C745 110 730 80 700 80Z" fill="#b5473a"/><circle cx="700" cy="112" r="11" fill="#f4ecd8"/><g fill="#8fb996"><circle cx="230" cy="200" r="40"/><circle cx="270" cy="230" r="32"/><circle cx="560" cy="430" r="45"/></g></svg>`,
  },
};
if (window.LANG !== 'es') window.EJEMPLO.paginas = [
`# First notebook
A sample notebook to see how it works.

## How to use it
- Click a page to **write**
- Esc to finish
- ← → or the corner to turn pages
- N or “＋ Page” to add another one

> Everything is saved for you, as text,
> in your notebooks folder.`,
`# Writing by hand
## Lists
- a loose idea
  - with an indent (Tab)
1. first step
2. second step
-> and a consequence

## Tasks
[x] create the notebook
[ ] fill some pages
[ ] add photos

==highlighted==, **bold**, *italics*, ~~struck out~~

!! What matters, in a box`,
`# My plant
![Pothos, day 1]({{planta}})
Water every 7–10 days, when the soil is dry.

## Notes
- indirect light
- it does not like the cold
- ==fertilise in spring==

A vertical photo goes beside the text.`,
`# Hike
![]({{paisaje}})
## Route
- start at 9:00
- 12 km, 600 m climb
- lunch at the viewpoint

-> A horizontal photo goes on top, full width.`,
`# Memories
![The viewpoint]({{paisaje}})
![Coffee]({{taza}})
![The plant]({{planta}})
Several photos and little text: collage.`,
`{cornell}
? What is photosynthesis?
Plants turn light into chemical energy.
- they need CO₂ and water
- they release O₂
? Where does it happen?
In the chloroplasts, thanks to chlorophyll.
? What is it for?
It gives sugars to the plant and oxygen to the air.
Resumen: light becomes sugar inside the chloroplasts.`,
`{mosaico}
# Mosaic
![]({{paisaje}})
![]({{taza}})
![]({{planta}})
![]({{mapa}})
With many photos and some text, the “Mosaic” layout sets them in rows, whole, without cropping.
Try others with the ▦ button above.`,
``,
];
