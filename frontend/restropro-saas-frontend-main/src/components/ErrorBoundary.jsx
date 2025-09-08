import React, { Component } from 'react';
import { toast } from 'react-hot-toast';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { 
      hasError: false,
      error: null,
      errorInfo: null
    };
  }

  static getDerivedStateFromError(error) {
    // Actualiza el estado para que el siguiente renderizado muestre la UI alternativa
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    // También puedes registrar el error en un servicio de reporte de errores
    console.error('Error capturado por ErrorBoundary:', error, errorInfo);
    this.setState({
      error: error,
      errorInfo: errorInfo
    });
    
    // Mostrar un toast de error
    toast.error('Ha ocurrido un error en la aplicación');
  }

  render() {
    if (this.state.hasError) {
      // Puedes renderizar cualquier UI alternativa
      return (
        <div className="error-boundary-fallback">
          <h2>Algo salió mal.</h2>
          <p>La aplicación ha encontrado un error inesperado. Por favor, intenta recargar la página.</p>
          <button 
            onClick={() => window.location.reload()}
            className="btn btn-primary"
          >
            Recargar página
          </button>
        </div>
      );
    }

    return this.props.children; 
  }
}

export default ErrorBoundary;