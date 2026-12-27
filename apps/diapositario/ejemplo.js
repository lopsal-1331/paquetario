// Sample presentation: goes through all the layouts and explains how they are written
window.EJEMPLO = `---
estilo: editorial
fondo: #F5EFE6
tinta: #221C17
acento: #B9461A
acento2: #4D6B2F
suave: #E9DECD
fuente-titulos: Fraunces
fuente-texto: DM Sans
decoracion: lineas
semilla: 7
pie: Diapositario · ejemplo
---

# Diapositivas que se *diseñan solas*
### Bienvenida
Escribe ideas; el diseño viene después
Diapositario · ${new Date().toLocaleDateString(window.LANG === 'es' ? 'es-ES' : 'en-GB', { month: 'long', year: 'numeric' })}
???
Esto son notas: solo se ven en la vista de presentadora (tecla P al presentar).

---

# Cómo funciona
Cada diapositiva elige su diseño según lo que escribas

---

## Lo que escribes decide el diseño
- Un **# título** solo es una portada o una sección
- Un **## título** con viñetas es una lista
- Una **> cita** con su autora ocupa toda la diapositiva
- Con **!!** salen cifras enormes
- Si la lista es de **Negrita**: texto, se convierte en tarjetas
- Si cada punto empieza por una fecha, sale una línea de tiempo

---

> La simplicidad es la máxima sofisticación.
— Atribuida a Leonardo da Vinci

---

## Por qué escribir en texto
!! 0 | cajas que alinear a mano
!! 15 | diseños que se eligen solos
!! 8 | estilos completos

---

## Tres botones para jugar
- **🎲 Variante**: otra versión del mismo diseño para esta diapositiva (Ctrl+.)
- **🎨 Paletas**: colores con contraste, generados o sacados de tu Pinterest
- **Estilo**: tipografía, colores y decoración de una vez, viendo tu diapositiva

---

## Un poco de historia
- 1945: Vannevar Bush imagina el *memex*
- 1968: La «madre de todas las demos»
- 1987: Nace el primer programa de diapositivas
- 2026: Escribes texto y el diseño se hace solo

---

## Del texto a la presentación
=> Escribes -> Se elige el diseño -> Eliges estilo y paleta -> Presentas

Pulsa **F5** para presentar y **P** para abrir la vista de presentadora.

---

## Antes
- Mover cajas con el ratón
- Pelearse con las alineaciones
- Una plantilla para todo
|||
## Ahora
- Escribir y pensar
- El diseño se ajusta solo
- Cada diapositiva tiene su ritmo

---

## También fórmulas
$$
\\hat{y} = \\sigma\\left(\\sum_{i=1}^{n} w_i x_i + b\\right)
$$
Se escriben en LaTeX entre dos líneas con dos dólares, o en línea como $E = mc^2$.

---

## Para comparar, una tabla
| Diseño | Cuándo sale |
|---|---|
| Lista | ## + viñetas |
| Cita | > texto + — autora |
| Cifras | !! valor y texto |
| Columnas | separadas por tres barras |

---

# ¡Gracias!
¿Preguntas?
Arrastra una imagen al editor para empezar a ilustrar
`;
if (window.LANG !== 'es') window.EJEMPLO = `${window.EJEMPLO.split('\npie:')[0]}
pie: Diapositario · example
---

# Slides that *design themselves*
### Welcome
Write ideas; the design comes later
Diapositario · ${new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
???
These are notes: only shown in the presenter view (P key while presenting).

---

# How it works
Each slide chooses its layout from what you write

---

## What you write decides the layout
- A **# title** alone is a front page or a section
- A **## title** with bullets is a list
- A **> quote** with its author fills the whole slide
- **!!** makes huge figures
- If the list is **Bold**: text, it becomes cards
- If each point starts with a date, you get a timeline

---

> Simplicity is the ultimate sophistication.
— Attributed to Leonardo da Vinci

---

## Why write in text
!! 0 | boxes to align by hand
!! 15 | layouts chosen for you
!! 8 | complete styles

---

## Three buttons to play with
- **🎲 Variant**: another version of the same layout for this slide (Ctrl+.)
- **🎨 Palettes**: colours with contrast, generated or taken from your Pinterest
- **Style**: fonts, colours and decoration at once, seeing your slide

---

## A bit of history
- 1945: Vannevar Bush imagines the *memex*
- 1968: The “mother of all demos”
- 1987: The first slide program is born
- 2026: You write text and the design makes itself

---

## From text to presentation
=> You write -> The layout is chosen -> You pick style and palette -> You present

Press **F5** to present and **P** to open the presenter view.

---

## Before
- Moving boxes with the mouse
- Fighting with alignment
- One template for everything
|||
## Now
- Writing and thinking
- The design adjusts itself
- Each slide has its own rhythm

---

## Formulas too
$$
\\hat{y} = \\sigma\\left(\\sum_{i=1}^{n} w_i x_i + b\\right)
$$
Write them in LaTeX between two lines with two dollars, or inline as $E = mc^2$.

---

## To compare, a table
| Layout | When it appears |
|---|---|
| List | ## + bullets |
| Quote | > text + — author |
| Figures | !! value and text |
| Columns | separated by three bars |

---

# Thank you!
Questions?
Drag an image into the editor to start illustrating
`;
