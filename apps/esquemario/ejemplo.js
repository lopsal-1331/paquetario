// Tema de ejemplo que se crea la primera vez (asignatura «Ejemplo»)
window.EJEMPLO = `---
caja: #2F8F83
titulo: #0D5C56
negrita: #1F2328
fuente-titulos: Fredoka
fuente-texto: Fredoka
letra: 100
subrayar-negrita: no
---

# 01 Biomimética
Imitar conscientemente modelos, procesos y sistemas de la naturaleza para crear tecnología
[BLOQUE I · INTRODUCCIÓN]

## Definición
Ciencia **interdisciplinaria** que estudia los modelos, procesos y sistemas de la naturaleza y los **imita de manera consciente** para crear nuevas tecnologías.
- Muchos grandes inventos se inspiran en estrategias de animales o plantas.
- La naturaleza como **mentora y guía**: no solo lo que se puede *extraer*, sino lo que nos puede *enseñar*.

## Ciclo de un algoritmo evolutivo
=> Inicializar -> Evaluar -> Seleccionar -> Cruzar -> Mutar -> ¿Parada?
Cuatro pilares: **población** · **diversidad** · **herencia** · **selección**.

## Tres tipos de biomímesis
| Tipo | Qué imita | Ejemplo |
|---|---|---|
| **Diseño** | Forma, morfología | Cardo -> **velcro** |
| **Proceso** | Secuencia de pasos | Escarabajo -> **red atrapanieblas** |
| **Sistema** | Elementos al unísono | Termitero -> **Eastgate Center** |

> **Clave**: la computación bioinspirada imita sobre todo ==procesos y sistemas==, no formas.

## Nivel de imitación · Arquitectura
- **Edificio termita**: conductos que regulan aire fresco y caliente -> temperatura constante.
- **Paneles con algas**: biomasa -> energía; absorben luz y CO~2~.

## Otros diseños
- Piel de **tiburón** -> bañadores de baja fricción.
- Patas del **camaleón** -> cinta adhesiva reutilizable.
- Flor de **loto** -> pintura que repele agua.
- Pico del **martín pescador** -> tren bala.

## Pregunta tipo examen
"Clasifica este ejemplo en diseño / proceso / sistema":
1. ¿Copia una **forma**? -> diseño.
2. ¿Copia una **secuencia de pasos**? -> proceso.
3. ¿Copia la **colaboración de muchos**? -> sistema.

## Ecuaciones
$$
v_i^{t+1} = w\\,v_i^t + c_1 r_1 (p_i - x_i) + c_2 r_2 (g - x_i) \\tag{1}
$$
Probabilidad en ACO: $p_{ij} \\propto \\tau_{ij}^{\\alpha}\\,\\eta_{ij}^{\\beta}$

## Chuleta comparativa {ancha}
| Técnica | Representación | Motor de búsqueda | Problema típico |
|---|---|---|---|
| **AG** | Cadena binaria | Cruce + mutación | Combinatorio |
| **EE** | Vector real + σ | Mutación gaussiana N(0,σ) | Optimización continua |
| **PSO** | Posición + velocidad | Inercia + memoria | Continuo |
| **ACO** | Camino en grafo | Feromona τ^α^ · heurística η^β^ | TSP, rutas |
`;

if (window.LANG !== 'es') window.EJEMPLO = `---
caja: #2F8F83
titulo: #0D5C56
negrita: #1F2328
fuente-titulos: Fredoka
fuente-texto: Fredoka
letra: 100
subrayar-negrita: no
---

# 01 Biomimetics
Consciously imitating models, processes and systems of nature to create technology
[BLOCK I · INTRODUCTION]

## Definition
**Interdisciplinary** science that studies the models, processes and systems of nature and **imitates them consciously** to create new technologies.
- Many great inventions take after strategies of animals or plants.
- Nature as **mentor and guide**: not only what we can *extract* from it, but what it can *teach* us.

## Cycle of an evolutionary algorithm
=> Initialise -> Evaluate -> Select -> Cross over -> Mutate -> Stop?
Four pillars: **population** · **diversity** · **inheritance** · **selection**.

## Three kinds of biomimetics
| Kind | What it imitates | Example |
|---|---|---|
| **Design** | Shape, morphology | Burdock -> **Velcro** |
| **Process** | Sequence of steps | Beetle -> **fog-catching net** |
| **System** | Parts acting together | Termite mound -> **Eastgate Centre** |

> **Key**: bio-inspired computing mostly imitates ==processes and systems==, not shapes.

## Level of imitation · Architecture
- **Termite building**: ducts that balance cool and warm air -> steady temperature.
- **Algae panels**: biomass -> energy; they absorb light and CO~2~.

## Other designs
- **Shark** skin -> low-drag swimsuits.
- **Gecko** feet -> reusable adhesive tape.
- **Lotus** flower -> paint that repels water.
- **Kingfisher** beak -> bullet train.

## Exam question
"Classify this example as design / process / system":
1. Does it copy a **shape**? -> design.
2. Does it copy a **sequence of steps**? -> process.
3. Does it copy how **many work together**? -> system.

## Equations
$$
v_i^{t+1} = w\\,v_i^t + c_1 r_1 (p_i - x_i) + c_2 r_2 (g - x_i) \\tag{1}
$$
Probability in ACO: $p_{ij} \\propto \\tau_{ij}^{\\alpha}\\,\\eta_{ij}^{\\beta}$

## Comparison sheet {ancha}
| Technique | Representation | Search engine | Typical problem |
|---|---|---|---|
| **GA** | Binary string | Crossover + mutation | Combinatorial |
| **ES** | Real vector + σ | Gaussian mutation N(0,σ) | Continuous optimisation |
| **PSO** | Position + velocity | Inertia + memory | Continuous |
| **ACO** | Path in a graph | Pheromone τ^α^ · heuristic η^β^ | TSP, routes |
`;
