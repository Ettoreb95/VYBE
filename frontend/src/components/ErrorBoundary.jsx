import React from 'react';

class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null, errorInfo: null };
    }

    static getDerivedStateFromError(error) {
        // Aggiorna lo stato in modo che il prossimo render mostri la UI di fallback.
        return { hasError: true };
    }

    componentDidCatch(error, errorInfo) {
        // Puoi anche registrare l'errore in un servizio di reporting errori
        console.error("ErrorBoundary caught an error", error, errorInfo);
        this.setState({ error, errorInfo });
    }

    handleRetry = () => {
        window.location.reload();
    };

    render() {
        if (this.state.hasError) {
            // Puoi renderizzare qualsiasi UI di fallback personalizzata
            return (
                <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4 py-12 sm:px-6 lg:px-8">
                    <div className="max-w-md w-full space-y-8 text-center">
                        <div>
                            <h2 className="mt-6 text-3xl font-extrabold text-gray-900">
                                Qualcosa è andato storto
                            </h2>
                            <p className="mt-2 text-sm text-gray-600">
                                Si è verificato un errore imprevisto. Ci scusiamo per il disagio.
                            </p>
                        </div>
                        
                        {process.env.NODE_ENV === 'development' && this.state.error && (
                            <div className="bg-red-50 p-4 rounded-md text-left overflow-auto max-h-60 text-xs text-red-800 border border-red-200">
                                <p className="font-bold">{this.state.error.toString()}</p>
                                <pre className="mt-2">{this.state.errorInfo.componentStack}</pre>
                            </div>
                        )}

                        <div>
                            <button
                                onClick={this.handleRetry}
                                className="group relative w-full flex justify-center py-2 px-4 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                            >
                                Riprova
                            </button>
                            <button
                                onClick={() => window.location.href = '/'}
                                className="mt-3 group relative w-full flex justify-center py-2 px-4 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                            >
                                Torna alla Home
                            </button>
                        </div>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}

export default ErrorBoundary;
