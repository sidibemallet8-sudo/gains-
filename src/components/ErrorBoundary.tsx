import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Une erreur inattendue est survenue.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      if (this.state.message.includes('Missing or insufficient permissions')) {
        friendly =
          'Accès refusé par les règles de sécurité Firestore. Vérifiez que vous êtes connecté avec votre compte Google.';
      }
      return (
        <div className="min-h-screen bg-[#FAFBF9] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-white border border-emerald-200 p-6 shadow-sm">
            <h2 className="text-xl font-bold text-[#0F241B]">
              Oups, une erreur s’est produite
            </h2>
            <p className="mt-2 text-sm text-slate-600 break-words">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-[#064E3B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#043927] transition-colors"
            >
              Recharger l’application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
