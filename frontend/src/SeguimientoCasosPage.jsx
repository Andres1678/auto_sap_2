import React from 'react';
import { useNavigate } from 'react-router-dom';
import MisCasosConsultor from './MisCasosConsultor';
export default function SeguimientoCasosPage() {
  const navigate = useNavigate();
  return <MisCasosConsultor pagina onClose={() => navigate('/')} />;
}
