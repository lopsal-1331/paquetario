// necesita REPORTARIO_REFS con una carpeta que tenga library.bib
const f0 = await api.libNuevo({ dir: lib.root, name: 'Citas', meta: { plantilla: 'articulo', titulo: 'Citas' }, cuerpo: '\n# Uno\n\nTexto.\n' });
await abrir(f0, 1e9); await espera(() => D.res && !compilando);
$('#btn-refs').click(); const q = $('#refs-q'); q.value = 'cost paths'; q.dispatchEvent(new Event('input'));
const b = await espera(() => $('[data-bibl]'), 5000); ok('sale la de tu biblioteca', !!b); const k = b?.dataset.bibl; b?.click();
ok('se cita', !!(await espera(() => valor(D.T.get('texto')).includes(`[@${k}]`), 5000)), valor(D.T.get('texto')));
ok('se añade al .bib', M.clavesBib(valor(bibTab())).includes(k), valor(bibTab()));
await compilado(); ok('compila con la cita', D.res.ok && !D.res.errores?.some((e) => /cita|citation/i.test(e.msg)), D.res.errores);
$('#btn-refs').click(); $('#refs-q').value = 'cost paths'; $('#refs-q').dispatchEvent(new Event('input')); await dormir(500); ok('ya no se ofrece dos veces', !$('[data-bibl]')); await api.foto('refs');
