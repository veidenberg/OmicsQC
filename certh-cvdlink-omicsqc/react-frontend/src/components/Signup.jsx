import React from 'react'
import { useState, useEffect } from 'react'
import { signupRequest } from '../services/apiservice'
import oncoscreenLogo from "../assets/CVDLINK_logo_banner.png"
import { Link, useNavigate } from 'react-router-dom'
var RFC5322Regex = /^[-!#$%&'*+/0-9=?A-Z^_a-z`{|}~](\.?[-!#$%&'*+/0-9=?A-Z^_a-z`{|}~])*@[a-zA-Z0-9](-*\.?[a-zA-Z0-9])*\.[a-zA-Z](-?[a-zA-Z0-9])+$/;
import { useTranslation } from 'react-i18next';
import EuFundedEN from '../assets/EuFunded_EN.png';
import EuFundedEL from '../assets/EuFunded_EL.png';
import useLocalizedAsset from '../hooks/useLocalizedAssets';

function Signup() {
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [surname, setSurname] = useState('')
  const [password, setPassword] = useState('')
  const [selectedRole, setSelectedRole] = useState('CLINICIAN');
  const [selectedCountry, setselectedCountry] = useState('Greece')
  const [message, setMessage] = useState('')
  const [errors, setErrors] = useState({});
  const { t } = useTranslation();
  const navigate = useNavigate();

   const euLogo = useLocalizedAsset({
        en: EuFundedEN,
        el: EuFundedEL
    });
  useEffect(() => {
    document.title = "Register";
  }, []);
  const handleChange = async e => {
    switch (e.target.name) {
      default: break;
      case 'username': setUsername(e.target.value); break;
      case 'email': setEmail(e.target.value); break;
      case 'password': setPassword(e.target.value); break;
      case 'roleselect': setSelectedRole(e.target.value); break;
      case 'name': setName(e.target.value); break;
      case 'surname': setSurname(e.target.value); break;
      case 'countryselect': setselectedCountry(e.target.value); break;
    }
  }
  //from https://github.com/manishsaraan/email-validator/blob/master/index.js
  function validateEmail(email) {
    if (!email) return false;

    var emailParts = email.split('@');

    if (emailParts.length !== 2) return false;

    var account = emailParts[0];
    var address = emailParts[1];

    if (account.length > 64) return false;

    else if (address.length > 255) return false;

    var domainParts = address.split('.');

    if (domainParts.some(function (part) {
      return part.length > 63;
    })) return false;

    return RFC5322Regex.test(email);

  };
  const handleSubmit = async e => {
    e.preventDefault();

    const newErrors = {};

    if (username.length > 16 || username.length < 4) {
      newErrors.username = t('validation.usernameLength');
    }

    if (password.length > 64 || password.length < 8) {
      newErrors.password = t('validation.passwordLength');
    }

    if (name.length < 3 || name.length > 64) {
      newErrors.name = t('validation.nameLength');
    }

    if (surname.length < 3 || surname.length > 64) {
      newErrors.surname = t('validation.surnameLength');
    }

    if (!validateEmail(email)) {
      newErrors.email = t('validation.invalidEmail');
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});

    try {
      setMessage(t('auth.signup.submitting'));
      const request = await signupRequest({username: username, email: email,password: password,name: name,surname: surname,roles: [selectedRole], country: selectedCountry})
      if (request.success) {
        navigate('/login', { replace: true })
      } else {
        setMessage(request.message)
      }
    } catch {
      setMessage(t('errors.serverError'));
    }
  }

  return (
    <div className="page-wrapper-dark-login bg-background-intro text-dark">
      <div className='mt-4 mx-auto my-4 p-4 rounded-4 shadow-lg bg-background-gray center-content-login'>
        <form>
          <img src={oncoscreenLogo} alt={t('common.logoAlt')} style={{ width: '100%', height: 'auto' }} />

          {/* <h4 className="text-center mb-4">{t('auth.signup.title')}</h4> */}

          <div className="mb-3">
            <div className="form-floating mb-3">
              <input
                type="text"
                id="username"
                name="username"
                className={`form-control ${errors.username ? 'is-invalid' : ''}`}
                value={username}
                onChange={handleChange}
                placeholder={t('auth.signup.username')}
              />
              <label htmlFor="username">{t('auth.signup.username')}</label>
              {errors.username && <div className="invalid-feedback">{errors.username}</div>}
            </div>

            <div className="form-floating mb-3">
              <input
                type="email"
                id="email"
                name="email"
                className={`form-control ${errors.email ? 'is-invalid' : ''}`}
                value={email}
                onChange={handleChange}
                placeholder={t('auth.signup.email')}
              />
              <label htmlFor="email">{t('auth.signup.email')}</label>
              {errors.email && <div className="invalid-feedback">{errors.email}</div>}
            </div>

            <div className="form-floating mb-3">
              <input
                type="password"
                id="password"
                name="password"
                className={`form-control ${errors.password ? 'is-invalid' : ''}`}
                value={password}
                onChange={handleChange}
                placeholder={t('auth.signup.password')}
              />
              <label htmlFor="password">{t('auth.signup.password')}</label>
              {errors.password && <div className="invalid-feedback">{errors.password}</div>}
            </div>

            <div className="form-floating mb-3">
              <input
                type="text"
                id="name"
                name="name"
                className={`form-control ${errors.name ? 'is-invalid' : ''}`}
                value={name}
                onChange={handleChange}
                placeholder={t('auth.signup.firstName')}
              />
              <label htmlFor="name">{t('auth.signup.firstName')}</label>
              {errors.name && <div className="invalid-feedback">{errors.name}</div>}
            </div>

            <div className="form-floating mb-3">
              <input
                type="text"
                id="surname"
                name="surname"
                className={`form-control ${errors.surname ? 'is-invalid' : ''}`}
                value={surname}
                onChange={handleChange}
                placeholder={t('auth.signup.surname')}
              />
              <label htmlFor="surname">{t('auth.signup.surname')}</label>
              {errors.surname && <div className="invalid-feedback">{errors.surname}</div>}
            </div>

            <div className="mb-3">
              <label htmlFor="role-select" className="form-label">
                {t('auth.signup.selectRole')}
                <span
                  className="text-info ms-2 fw-bold"
                  data-bs-toggle="tooltip"
                  data-bs-placement="right"
                  title={t('auth.signup.roleTooltip')}
                  style={{ cursor: 'pointer', fontSize: '1.2rem' }}
                >
                  &#9432;
                </span>
              </label>
              <select
                id="role-select"
                name="roleselect"
                className="form-select"
                value={selectedRole}
                onChange={handleChange}
              >
                <option value="CLINICIAN">{t('auth.roles.clinician')}</option>
              </select>
            </div>
          </div>

          <h3 className="text-center text-danger mt-4">{message}</h3>

          <div className="d-flex justify-content-center align-items-center">
            <button onClick={handleSubmit} className="btn btn-projectcolored btn-lg">
              {t('auth.signup.registerButton')}
            </button>
          </div>

          <h4 className="mt-3 text-center fs-6">
            {t('auth.signup.haveAccount')} <Link to="/login" className="loginsignup-link">{t('auth.signup.loginLink')}</Link>
          </h4>
        </form>
        <div className="d-flex justify-content-center align-items-center mx-auto mt-3" style={{ maxWidth: '15rem' }}>
          <img src={euLogo} alt={t('common.euFundedAlt')} className="img-fluid" style={{ maxWidth: '100%', height: 'auto' }} />
        </div>
      </div>
    </div>
  )
}

export default Signup
