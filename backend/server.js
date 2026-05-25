const express = require('express');
const cors = require('cors');
const mysql = require('mysql2');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

// Conexion a base de datos 
const db = mysql.createPool({
  host: 'localhost',
  user: 'root',          
  password: 'Siempre1',          
  database: 'control_referencias'
});

// 1. RUTA DE LOGIN 
app.post('/api/login', (req, res) => {
  const { correo, password, tipo } = req.body; // admin, alumno, profesor

  const query = `SELECT * FROM usuario WHERE correo = ? AND contrasena = ? AND tipo_usuario = ?`;

  db.query(query, [correo, password, tipo], (err, results) => {
    if (err) return res.status(500).json({ message: "Error en el servidor", error: err.message });
    if (results.length === 0) return res.status(401).json({ message: "Correo o contraseña incorrectos" });
    
    const u = results[0];
    res.json({ 
      id: u.id_usuario, 
      nombre: u.nombre, 
      correo: u.correo, 
      tipo: u.tipo_usuario 
    });
  });
});

//  RUTA PARA OBTENER TODAS LAS REFERENCIAS 
app.get('/api/referencias', (req, res) => {
  // CAMBIO AQUÍ: Ahora consultamos la vista que une autores, áreas y materias
  const query = `SELECT * FROM vista_referencias_completas`;
  
  db.query(query, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

// 3. RUTA PARA ELIMINAR REFERENCIA (Se queda exactamente igual)
app.delete('/api/referencias/:id', (req, res) => {
  const { id } = req.params;
  db.query('DELETE FROM referencia WHERE id_referencia = ?', [id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Eliminado con éxito' });
  });
});

// RUTA PARA OBTENER LOS TOTALES REALES DE LAS TABLAS DE CATÁLOGO
app.get('/api/stats-globales', (req, res) => {
  // Ejecutamos una sola consulta combinada para no anidar callbacks
  const query = `
    SELECT 
      (SELECT COUNT(*) FROM asignatura) AS totalMaterias,
      (SELECT COUNT(*) FROM area_conocimiento) AS totalAreas
  `;

  db.query(query, (err, results) => {
    if (err) {
      return res.status(500).json({ error: "Error al consultar los catálogos", details: err.message });
    }
    
    // Como es un solo renglón, respondemos con el primer elemento
    res.json({
      totalMaterias: results[0].totalMaterias,
      totalAreas: results[0].totalAreas
    });
  });
});


const PORT = 5000;
app.listen(PORT, () => console.log(`Servidor corriendo en http://localhost:${PORT}`));