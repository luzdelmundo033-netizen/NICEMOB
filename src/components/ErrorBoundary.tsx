import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Ocurrió un error inesperado.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('NICEMOB UI Error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F6F9FE] p-6">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-[#EEF4FF] text-[#0B63F6]">
              <AlertCircle className="h-6 w-6" />
            </div>
            <h1 className="font-display text-lg font-bold text-[#0F172A]">
              Algo salió mal en NICEMOB
            </h1>
            <p className="mt-2 text-sm text-[#52627A]">
              Puedes recargar la página para continuar explorando las apps y juegos.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#0B63F6] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#094EC7]"
            >
              <RefreshCw className="h-4 w-4" />
              Recargar tienda
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
