import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getExternalTools } from '../services/apiservice';
import { embeddedToolUrl, getQualityControlTools } from '../services/dataQCTools';

function DataQC() {
  const { toolId } = useParams();
  const { t } = useTranslation();
  const [tools, setTools] = useState([]);
  const [invalidCount, setInvalidCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const selected = tools.find(tool => tool.id === toolId);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    getExternalTools().then(response => {
      if (cancelled) return;
      if (!response.success || !Array.isArray(response.data)) {
        console.error('Unable to load Data QC tools:', response.message || 'Invalid response');
        setError(true);
      } else {
        const result = getQualityControlTools(response.data, window.location.origin);
        if (result.invalidCount) console.warn('Invalid Data QC tool registrations:', result.invalidCount);
        setTools(result.tools);
        setInvalidCount(result.invalidCount);
      }
      setLoading(false);
    }).catch(loadError => {
      if (cancelled) return;
      console.error('Unable to load Data QC tools:', loadError);
      setError(true);
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [attempt]);

  useEffect(() => {
    document.title = selected ? `${selected.name} - CVDLINK` : `${t('dataQC.title')} - CVDLINK`;
  }, [selected, t]);

  if (!loading && !error && toolId && selected?.embed === true) {
    return (
      <main className="data-qc-workspace">
        <iframe
          className="data-qc-frame"
          title={selected.name}
          src={embeddedToolUrl(selected.url, window.location.origin)}
        />
      </main>
    );
  }

  return (
    <main className="main-theme-dark main-single-page-container">
      <section className="model-library-shell main-single-component-centered overflow-auto">
        <header className="model-library-header">
          <div>
            <p className="model-library-eyebrow">{t('dataQC.eyebrow')}</p>
            <h1>{t('dataQC.title')}</h1>
            <p className="model-library-subtitle">{t('dataQC.subtitle')}</p>
          </div>
        </header>
        <div className="content-controller">
          {loading ? (
            <p role="status">{t('dataQC.loading')}</p>
          ) : error ? (
            <div className="model-library-empty" role="alert">
              <h2>{t('dataQC.loadError')}</h2>
              <button className="btn btn-projectcolored" onClick={() => setAttempt(value => value + 1)}>
                {t('dataQC.retry')}
              </button>
            </div>
          ) : toolId ? (
            <div className="model-library-empty">
              <h2>{t('dataQC.toolNotFound')}</h2>
              <Link className="btn btn-projectcolored" to="/external-tools">{t('dataQC.back')}</Link>
            </div>
          ) : (
            <>
              {invalidCount > 0 && <p className="data-qc-warning" role="alert">{t('dataQC.invalidTools')}</p>}
              {tools.length === 0 ? (
                <div className="model-library-empty">
                  <h2>{t('dataQC.emptyTitle')}</h2>
                  <p>{t('dataQC.emptyDescription')}</p>
                </div>
              ) : (
                <div className="data-qc-grid">
                  {tools.map(tool => (
                    <article className="data-qc-card" key={tool.id}>
                      <div className="data-qc-card-icon" aria-hidden="true"><i className="bi bi-clipboard2-check" /></div>
                      <div>
                        <h2>{tool.name}</h2>
                        {tool.subcategory && <p className="data-qc-category">{tool.subcategory}</p>}
                        {tool.description && <p>{tool.description}</p>}
                        {tool.inputType && <p><strong>{t('dataQC.input')}:</strong> {tool.inputType}</p>}
                        {tool.outputType && <p><strong>{t('dataQC.output')}:</strong> {tool.outputType}</p>}
                      </div>
                      {tool.embed === true ? (
                        <Link className="btn btn-projectcolored" to={`/external-tools/${tool.id}`}>{t('dataQC.open')}</Link>
                      ) : (
                        <a className="btn btn-projectcolored" href={tool.url}>{t('dataQC.open')}</a>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </main>
  );
}

export default DataQC;
