import { Component, useEffect, useState } from 'react';
import { latestBackupAt, restoreLatestBackup } from '../cloud/localBackup.js';

/**
 * Versão 4.1: o jogo nunca mais fica numa tela preta. Qualquer erro que escape de um componente
 * cai aqui: RECARREGAR tenta de novo do mesmo save; RESTAURAR BACKUP põe de volta a última cópia
 * do aparelho (o IndexedDB, de até 15 s atrás) e recarrega. O save não é apagado em nenhum dos dois.
 */
function CrashPanel({ error }) {
  const [backupAt, setBackupAt] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    let alive = true;
    latestBackupAt()
      .then((at) => alive && setBackupAt(at))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const reload = () => globalThis.location?.reload();
  const restore = async () => {
    setBusy(true);
    const ok = await restoreLatestBackup().catch(() => false);
    if (ok) reload();
    else {
      setBusy(false);
      setMsg('Não achei cópia neste aparelho.');
    }
  };

  const when = backupAt ? new Date(backupAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : null;
  return (
    <div className="crash-screen" role="alert">
      <div className="crash-box">
        <p className="crash-title">DEU RUIM NA MESA</p>
        <p className="crash-text">Algo travou aqui. O seu progresso continua guardado.</p>
        <div className="crash-actions">
          <button type="button" className="crash-btn" onClick={reload}>
            RECARREGAR
          </button>
          {when && (
            <button type="button" className="crash-btn crash-btn-alt" onClick={restore} disabled={busy}>
              RESTAURAR BACKUP
            </button>
          )}
        </div>
        {when && <p className="crash-note">Cópia de {when}</p>}
        {msg && <p className="crash-note">{msg}</p>}
        <p className="crash-code">{String(error?.message ?? error ?? '').slice(0, 140)}</p>
      </div>
    </div>
  );
}

export default class CrashBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Buxaria travou:', error, info?.componentStack);
  }

  render() {
    if (this.state.error) return <CrashPanel error={this.state.error} />;
    return this.props.children;
  }
}
