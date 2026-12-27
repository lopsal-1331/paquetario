# Introduction

Write in **simple text** and see the *real* PDF beside it, compiled with LaTeX. Formulas go between dollars, $h(s)\le h^{*}(s)$, and citations in brackets [@hart1968]. You can also ==highlight== or write `code`.

- Lists start with a hyphen
- And they can have checkboxes or nested points
  - like this one

:::definicion Admissible heuristic
A heuristic $h$ is admissible if $h(s)\le h^{*}(s)$ for every state $s$.
:::

# Method

The evaluation function of A* is defined in @eq:f:

$$ f(s) = g(s) + h(s) $$ {#eq:f}

where $g(s)$ is the accumulated cost. @tab:res compares the results.

Tabla: Results per planner {#tab:res}
| Planner      | Solved    | Time (s)   |
|:-------------|:---------:|-----------:|
| LAMA-first   |    20     |       1.8  |
| LAMA-2011    |    20     |      42.5  |
| FDSS-2023    |    16     |     310.2  |

## Code

```python Cost of a plan
def cost(plan):
    # sum of the costs of each action
    return sum(a.cost for a in plan)
```

:::nota
Blocks open with three colons and close the same way.
:::

:::ejemplo Reading the table
FDSS-2023 only returns optimal plans: it solves fewer, but guarantees $C=C^{*}$.
:::

# Conclusions

Change the template, the palette or the number of columns above: the text is not touched.
