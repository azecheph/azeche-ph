// ══════════════════════════════════════════════════════════════════════
// COPIA PÚBLICA DE PROPIETARIOS PARA LAS ASAMBLEAS
//
// propietarios/ exige sesión (tiene documento, teléfono, correo, matrículas…).
// Las páginas que usan los propietarios sin iniciar sesión (registro y votación
// por QR, pantalla y resultados de la asamblea) leen esta copia:
//
//   propietarios_publico/{edificio}/{key} = { apto, nombre, coeficiente }
//
// - Usa las mismas claves que propietarios/, así los registros de asistencia
//   y los votos siguen apuntando al mismo propietario.
// - Solo entran los propietarios (tipo vacío o "Propietario"); los residentes no.
// - Los inmuebles de un mismo dueño (mismo documento) llevan el mismo nombre,
//   para que la página del propietario los siga sumando como hoy. Si dos dueños
//   distintos tienen el mismo nombre, al segundo se le agrega " (2)".
//
// La copia la escriben, con sesión, Residentes y Propietarios y Votación admin.
// ══════════════════════════════════════════════════════════════════════

const esGaraje = (apto) => !!apto && /^g\d|garaje|garage|parq|dep/i.test(String(apto).trim())
const esPropietario = (p) => !p.tipo || p.tipo === 'Propietario' || p.tipo === 'propietario'

export function copiaPublicaEdificio(registros) {
  const entradas = Object.entries(registros || {}).filter(([, p]) => p && typeof p === 'object' && esPropietario(p))
  // Agrupar como lo hace asamblea-propietario: por documento, o por nombre si no hay documento
  const grupos = new Map()
  for (const [key, p] of entradas) {
    const id = String(p.documento || p.nombre || key).trim().toLowerCase()
    if (!grupos.has(id)) grupos.set(id, { nombre: p.nombre, principal: false, claves: [] })
    const g = grupos.get(id)
    g.claves.push(key)
    if (!g.principal && !esGaraje(p.apto)) { g.principal = true; g.nombre = p.nombre }
  }
  // Nombres distintos para dueños distintos
  const usados = new Map()
  const copia = {}
  for (const g of grupos.values()) {
    let nombre = String(g.nombre || 'Propietario').trim()
    const base = nombre.toLowerCase()
    const n = (usados.get(base) || 0) + 1
    usados.set(base, n)
    if (n > 1) nombre = `${nombre} (${n})`
    for (const key of g.claves) {
      const p = registros[key]
      const fila = { nombre }
      if (p.apto !== undefined && p.apto !== '') fila.apto = p.apto
      if (p.coeficiente !== undefined && p.coeficiente !== '') fila.coeficiente = p.coeficiente
      copia[key] = fila
    }
  }
  return copia
}

// Escribe la copia (todo propietarios/ si no se indica edificio). Solo escribe si cambió.
const ultimo = {}
export async function sincronizarPropietariosPublico(db, { ref, get, set }, datos, edificio = null) {
  if (!datos || typeof datos !== 'object' || !Object.keys(datos).length) return
  const ruta = edificio ? `propietarios_publico/${edificio}` : 'propietarios_publico'
  const copia = edificio
    ? copiaPublicaEdificio(datos)
    : Object.fromEntries(Object.entries(datos).map(([ed, regs]) => [ed, copiaPublicaEdificio(regs)]))
  const json = JSON.stringify(copia)
  if (ultimo[ruta] === json) return
  try {
    const actual = await get(ref(db, ruta))
    if (JSON.stringify(actual.val() || {}) !== json) await set(ref(db, ruta), copia)
    ultimo[ruta] = json
  } catch (err) {
    console.warn('No se pudo actualizar ' + ruta + ':', err.message)
  }
}

// Lee los propietarios de un edificio para las páginas de asamblea.
// Primero la copia pública; si aún no existe o no se puede leer, propietarios/
// (que solo responde mientras siga abierto o si hay sesión).
export async function leerPropietariosAsamblea(db, { ref, get }, edificio) {
  let publico = null
  try {
    publico = await get(ref(db, `propietarios_publico/${edificio}`))
    if (publico.exists()) return publico
  } catch (err) {
    console.warn('Sin acceso a propietarios_publico, se usa propietarios:', err.message)
  }
  try {
    return await get(ref(db, `propietarios/${edificio}`))
  } catch (err) {
    if (publico) return publico
    throw err
  }
}
