import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import oncoscreenLogo from '../assets/CVDLINK_logo_banner.png';
import { useTranslation } from 'react-i18next';
import { FaUser } from 'react-icons/fa';
const activeLink = ({ isActive }) => `nav-link ${isActive ? 'active-link' : ''}`;
// import { useWS } from '../auth/WebSocketContext';
import { useNotifications } from '../auth/NotificationContext';

function LanguageFlag({ language }) {
  if (language === 'el') {
    return (
      <svg className="app-navbar-flag" viewBox="0 0 27 18" aria-hidden="true">
        <rect width="27" height="18" fill="#fff" />
        <path d="M0 0h27v2H0zm0 4h27v2H0zm0 4h27v2H0zm0 4h27v2H0zm0 4h27v2H0z" fill="#0d5eaf" />
        <rect width="10" height="10" fill="#0d5eaf" />
        <path d="M4 0h2v10H4zM0 4h10v2H0z" fill="#fff" />
      </svg>
    )
  }

  return (
    <svg className="app-navbar-flag" viewBox="0 0 30 18" aria-hidden="true">
      <rect width="30" height="18" fill="#21468b" />
      <path d="M0 0l30 18M30 0L0 18" stroke="#fff" strokeWidth="5" />
      <path d="M0 0l30 18M30 0L0 18" stroke="#cf142b" strokeWidth="2" />
      <path d="M15 0v18M0 9h30" stroke="#fff" strokeWidth="6" />
      <path d="M15 0v18M0 9h30" stroke="#cf142b" strokeWidth="3" />
    </svg>
  )
}



function NavTwo() {
  const { user, logout } = useAuth();
  const { t, i18n } = useTranslation();
  const { unviewedCount } = useNotifications();
//   const { lastMessage } = useWS();
//   useEffect(() => {
//   if (lastMessage?.type === 'taskUpdate') {
//     // update your state
//   }
// }, [lastMessage]);
  return (
    <nav className="navbar navbar-expand app-navbar">
      {/* Logo */}
      <Link className="navbar-brand app-navbar-brand" to="/models" aria-label="CVDLINK models">
        <img
          src={oncoscreenLogo}
          alt="CVDLINK"
          className="app-navbar-logo"
        />
      </Link>


      {/* Collapsible section */}
      <div className="d-flex align-items-center w-100 app-navbar-content" id="navbarSupportedContent">

        <ul className="navbar-nav me-auto app-navbar-primary">
          {user && (
            <>
              {/* ADMIN Navigation */}
              {user.roles.includes('ADMIN') && (
                <>
                  {/* <li className="nav-item">
                    <NavLink className={activeLink} to="/users">{t('nav.users')}</NavLink>
                  </li> */}
                  <li className="nav-item">
                    <NavLink className={activeLink} to="/models">{t('nav.datasetView')}</NavLink>
                  </li>
                  {/* <li className="nav-item">
                    <NavLink className={activeLink} to="/viewer">{t('nav.xAiViewer')}</NavLink>
                  </li> */}
                  {/* <li className="nav-item">
                    <NavLink className={activeLink} to="/cvdcalc">{t('nav.riskCalc')}</NavLink>
                  </li> */}
                  <li className="nav-item">
                    <NavLink className={activeLink} to="/feedback/view">{t('nav.feedback')}</NavLink>
                  </li>




                </>
              )}

              {/* TRAINER Navigation */}
              {user.roles.includes('RESEARCHER') && (
                <>
                  <li className="nav-item">
                    <NavLink className={activeLink} to="/models">{t('nav.datasetView')}</NavLink>
                  </li>
                   {/* <li className="nav-item">
                    <NavLink className={activeLink} to="/builder">{t('nav.datasetBuilder')}</NavLink>
                  </li> */}
                  <li className="nav-item">
                    <NavLink className={activeLink} to="/results">
                      {t('nav.taskViewer')}
                      {unviewedCount > 0 && <span className="app-navbar-count">{unviewedCount}</span>}
                    </NavLink>
                  </li>
                  {/* <li className="nav-item">
                    <NavLink className={activeLink} to="/viewer">{t('nav.xAiViewer')}</NavLink>
                  </li> */}
                  {/* <li className="nav-item">
                    <NavLink className={activeLink} to="/cvdcalc">{t('nav.riskCalc')}</NavLink>
                  </li> */}
                  <li className="nav-item">
                    <NavLink className={activeLink} to="/feedback/submit">{t('nav.submitFeedback')}</NavLink>
                  </li>
                </>
              )}

              {/* TRAINEE Navigation */}
              {user.roles.includes('CLINICIAN') && (
                <>
                  <li className="nav-item">
                    <NavLink className={activeLink} to="/models">{t('nav.datasetView')}</NavLink>
                  </li>
                  <li className="nav-item">
                    <NavLink className={activeLink} to="/results">
                      {t('nav.taskViewer')}
                      {unviewedCount > 0 && <span className="app-navbar-count">{unviewedCount}</span>}
                    </NavLink>
                  </li>
                  {/* <li className="nav-item">
                    <NavLink className={activeLink} to="/viewer">{t('nav.xAiViewer')}</NavLink>
                  </li> */}
                  <li className="nav-item">
                    <NavLink className={activeLink} to="/feedback/submit">{t('nav.submitFeedback')}</NavLink>
                  </li>
                  {/* <li className="nav-item">
                    <NavLink className={activeLink} to="/cvdcalc">{t('nav.riskCalc')}</NavLink>
                  </li> */}
                </>
              )}
              {['ADMIN', 'RESEARCHER', 'CLINICIAN'].some(role => user.roles.includes(role)) && (
                <li className="nav-item">
                  <NavLink className={activeLink} to="/external-tools">{t('nav.dataQC')}</NavLink>
                </li>
              )}
            </>
          )}
        </ul>

        {/* Right side: login/logout/user info */}
        <div className="navbar-nav ms-auto app-navbar-actions">
          <div className="app-navbar-language-switch" role="group" aria-label="Language">
            {['en', 'el'].map(language => (
              <button
                key={language}
                type="button"
                className={`app-navbar-language-button ${i18n.language === language ? 'active' : ''}`}
                onClick={() => i18n.changeLanguage(language)}
                aria-label={language === 'en' ? 'English' : 'Greek'}
                aria-pressed={i18n.language === language}
                title={language === 'en' ? 'English' : 'Greek'}
              >
                <LanguageFlag language={language} />
              </button>
            ))}
          </div>
          <details className="app-navbar-language-mobile">
            <summary aria-label="Choose language" title="Choose language">
              <LanguageFlag language={i18n.language} />
            </summary>
            <div className="app-navbar-language-menu">
              {['en', 'el'].map(language => (
                <button
                  key={language}
                  type="button"
                  className={i18n.language === language ? 'active' : ''}
                  onClick={(event) => {
                    i18n.changeLanguage(language)
                    event.currentTarget.closest('details')?.removeAttribute('open')
                  }}
                  aria-label={language === 'en' ? 'English' : 'Greek'}
                  title={language === 'en' ? 'English' : 'Greek'}
                >
                  <LanguageFlag language={language} />
                </button>
              ))}
            </div>
          </details>
          {user ? (
            <div className="d-flex align-items-center app-navbar-user">
              <span className="app-navbar-user-name" title={user.username}>
                <FaUser className="app-navbar-user-icon" aria-hidden="true" />
                <span>{user.username}</span>
              </span>
              {/* <NavLink className={activeLink} to="/settings">{t('nav.profile')}</NavLink> */}
              <button onClick={logout} className="btn btn-projectcolored btn-sm app-navbar-logout">
                {t('nav.logout')}
              </button>
            </div>
          ) : (
            <>
              {/* <li className="nav-item">
                <NavLink className={activeLink} to="/login">{t('nav.login')}</NavLink>
              </li>
              <li className="nav-item">
                <NavLink className={activeLink} to="/register">{t('nav.signUp')}</NavLink>
              </li> */}
            </>
          )}
        </div>
      </div>
    </nav>
  );
}

export default NavTwo;
