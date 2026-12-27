// plantillas privadas: hay que copiarlas antes en <salida>/privadas/datos/plantillas
const priv = plantillas.length ? plantillas : (await leerPlantillas(), plantillas), P = priv.filter((p) => p.dir.includes('/datos/plantillas/'));
ok('se listan', P.length > 0, priv.map((p) => p.id)); ok('sin repetir', new Set(priv.map((p) => p.id)).size === priv.length);
for (const p of P) {
  const f = await api.libNuevo({ dir: lib.root, name: 'Con ' + p.id, meta: { plantilla: p.id, titulo: 'Prueba', asignatura: 'Asignatura', autores: 'Nombre Apellidos | 100000000' }, cuerpo: '\n# Uno\n\nTexto con $x^2$.\n' });
  await abrir(f, 1e9); await espera(() => D.res && !compilando); ok(p.id + ': compila', D.res.ok && Visor.paginas > 0, D.res.errores); ok(p.id + ': conserva su nombre', D.pl.id === p.id && !D.pl.mia, D.pl.id); await api.foto(p.id);
}
