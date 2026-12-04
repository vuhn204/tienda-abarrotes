const productosModel = require('./productos.model');

// Precio debe ser un número mayor a 0; stock, un entero mayor o igual a 0 (si viene)
function validarNumeros(precio, stock) {
  if (!(Number(precio) > 0) || Number.isNaN(Number(precio))) {
    return 'precioUnit debe ser un número mayor a 0';
  }
  if (stock !== undefined && !(Number.isInteger(Number(stock)) && Number(stock) >= 0)) {
    return 'stock debe ser un entero mayor o igual a 0';
  }
  return null;
}

// Fechas opcionales, pero si vienen deben ser reales y con formato AAAA-MM-DD
function esFechaValida(valor) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(valor))) return false;
  const fecha = new Date(`${valor}T00:00:00Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor;
}

function validarFechas(body) {
  const produccion = body.fechaProduccion ?? body.fecha_produccion;
  const caducidad = body.fechaCaducidad ?? body.fecha_caducidad;
  if (produccion && !esFechaValida(produccion)) {
    return 'fechaProduccion debe ser una fecha válida con formato AAAA-MM-DD';
  }
  if (caducidad && !esFechaValida(caducidad)) {
    return 'fechaCaducidad debe ser una fecha válida con formato AAAA-MM-DD';
  }
  if (produccion && caducidad && caducidad < produccion) {
    return 'fechaCaducidad no puede ser anterior a fechaProduccion';
  }
  return null;
}

// Devuelve todos los productos activos
async function getAll(req, res, next) {
  try {
    const productos = await productosModel.findAll();
    res.json(productos);
  } catch (error) {
    next(error);
  }
}

// Busca un producto por id, devuelve 404 si no existe
async function getById(req, res, next) {
  try {
    const producto = await productosModel.findById(req.params.id);
    if (!producto) {
      return res.status(404).json({ mensaje: 'Producto no encontrado' });
    }
    res.json(producto);
  } catch (error) {
    next(error);
  }
}

// Crea un producto nuevo, validando los campos mínimos
async function create(req, res, next) {
  try {
    const { nombre, categoria } = req.body;
    const precioUnit = req.body.precioUnit ?? req.body.precio_unit;
    if (!nombre || !categoria || !precioUnit) {
      return res.status(400).json({ mensaje: 'nombre, categoria y precioUnit (o precio_unit) son obligatorios' });
    }
    const errorValidacion = validarNumeros(precioUnit, req.body.stock) || validarFechas(req.body);
    if (errorValidacion) {
      return res.status(400).json({ mensaje: errorValidacion });
    }
    const nuevoProducto = await productosModel.create(req.body);
    res.status(201).json(nuevoProducto);
  } catch (error) {
    next(error);
  }
}

// Actualiza un producto existente
async function update(req, res, next) {
  try {
    const producto = await productosModel.findById(req.params.id);
    if (!producto) {
      return res.status(404).json({ mensaje: 'Producto no encontrado' });
    }
    // Un producto dado de baja no se puede modificar
    if (!producto.activo) {
      return res.status(400).json({ mensaje: 'El producto está dado de baja y no se puede modificar' });
    }
    const precioActualizado = req.body.precioUnit ?? req.body.precio_unit;
    if (!req.body.nombre || !req.body.categoria || !precioActualizado) {
      return res.status(400).json({ mensaje: 'nombre, categoria y precioUnit (o precio_unit) son obligatorios' });
    }
    const errorValidacion = validarNumeros(precioActualizado, req.body.stock) || validarFechas(req.body);
    if (errorValidacion) {
      return res.status(400).json({ mensaje: errorValidacion });
    }
    const productoActualizado = await productosModel.update(req.params.id, req.body);
    res.json(productoActualizado);
  } catch (error) {
    next(error);
  }
}

// Baja lógica: no borra el registro, solo lo marca como inactivo
async function remove(req, res, next) {
  try {
    // No se puede dar de baja dos veces al mismo producto
    const producto = await productosModel.findById(req.params.id);
    if (!producto || !producto.activo) {
      return res.status(404).json({ mensaje: 'Producto no encontrado o ya estaba dado de baja' });
    }
    const eliminado = await productosModel.remove(req.params.id);
    if (!eliminado) {
      return res.status(404).json({ mensaje: 'Producto no encontrado' });
    }
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

module.exports = { getAll, getById, create, update, remove };