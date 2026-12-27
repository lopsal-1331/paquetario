# Introducción

Escribe en **texto sencillo** y a un lado verás el PDF *de verdad*, compilado con LaTeX. Las fórmulas van entre dólares, $h(s)\le h^{*}(s)$, y las citas con corchetes [@hart1968]. También puedes ==resaltar== o escribir `código`.

- Las listas empiezan con un guion
- Y pueden tener casillas o subapartados
  - como este

:::definicion Heurística admisible
Una heurística $h$ es admisible si $h(s)\le h^{*}(s)$ para todo estado $s$.
:::

# Método

La función de evaluación de A* se define en @eq:f:

$$ f(s) = g(s) + h(s) $$ {#eq:f}

donde $g(s)$ es el coste acumulado. En la @tab:res se comparan los resultados.

Tabla: Resultados por planificador {#tab:res}
| Planificador | Resueltos | Tiempo (s) |
|:-------------|:---------:|-----------:|
| LAMA-first   |    20     |       1.8  |
| LAMA-2011    |    20     |      42.5  |
| FDSS-2023    |    16     |     310.2  |

## Código

```python Coste de un plan
def coste(plan):
    # suma de los costes de cada acción
    return sum(a.coste for a in plan)
```

:::nota
Los bloques se abren con tres dos puntos y se cierran igual.
:::

:::ejemplo Lectura de la tabla
FDSS-2023 solo devuelve planes óptimos: resuelve menos, pero garantiza $C=C^{*}$.
:::

# Conclusiones

Cambia la plantilla, la paleta o el número de columnas arriba: el texto no se toca.
