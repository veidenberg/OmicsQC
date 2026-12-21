import React from 'react'
import { useState, useEffect } from 'react'
import {loginRequest} from '../services/apiservice'
import { useAuth } from '../auth/AuthContext';
import oncoscreenLogo from "../assets/CVDLINK_logo_banner.png"
import { Link } from 'react-router'
import { useNavigate } from 'react-router-dom';
// import EuFunded from '../assets/EuFunded.png';
import { useTranslation } from 'react-i18next';
import EuFundedEN from '../assets/EuFunded_EN.png';
import EuFundedEL from '../assets/EuFunded_EL.png';
import useLocalizedAsset from '../hooks/useLocalizedAssets';

function Login() {
    const [loginInput, setLoginInput] = useState('')
    const [passwordInput, setPasswordInput] = useState('')
    const [message, setMessage] = useState('')
    const [resendVerificationButton, setResendVerificationButton] = useState(false)
    const [verificationId, setVerificationId] = useState('')
    const { login, user } = useAuth();
    const [errors, setErrors] = useState({});
    const navigate = useNavigate()
    const { t, i18n } = useTranslation();
    const euLogo = useLocalizedAsset({
        en: EuFundedEN,
        el: EuFundedEL
    });

    useEffect(() => {
        document.title = "Login";
        if (!user) {
            navigate('/login');
        // } else if (user.roles.includes('ADMIN')) {
        //     navigate('/results');
        } else if (user.roles.includes('CLINICIAN')) {
            navigate('/results');
        } else if (user.roles.includes('RESEARCHER')) {
            navigate('/results');
        } else {
            navigate('/unauthorized');
        }
    }, []);
    const handleChange = async e => {
        switch (e.target.name) {
            default: break;
            case 'logininput': setLoginInput(e.target.value); break;
            case 'passwordinput': setPasswordInput(e.target.value); break;
        }
    }
    const handleSubmit = async e => {
        e.preventDefault();

        const newErrors = {};


        if (loginInput.length > 16 || loginInput.length < 4) {
            newErrors.username = t('validation.usernameLength');
        }

        if (passwordInput.length > 64 || passwordInput.length < 8) {
            newErrors.password = t('validation.passwordLength')
        }

        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            return;
        }

        // Clear errors if everything passes
        setErrors({});





        try {
            const request = await loginRequest({username: loginInput, password: passwordInput})
            console.log(request)
            switch (request.code) {
                case 'INVALID_CREDENTIALS':
                    setMessage(request.message)
                    break;
                case 'NOT_VERIFIED':
                    setMessage(request.message)
                    setResendVerificationButton(true)
                    setVerificationId(request.verificationId)
                    break;
                case 'SERVER_ERROR':
                    setMessage(request.message)
                    break;
                case 'APPROVAL_PENDING':
                    setMessage(request.message)
                    break;
                case 'APPROVAL_DENIED':
                    setMessage(request.message)
                    break;
                case 'SUCCESS':
                    login(request.user)
                    break;
                default:
                    break;
            }
        } catch (error) {
            setMessage('An error has occured with the server.')
        }


    }
    return (
        <div className="page-wrapper-dark-login bg-background-intro text-dark">
            <div className='mt-4 mx-auto my-4 p-4 rounded-4 shadow-lg bg-background-gray center-content-login'>
                <form>
                    <img src={oncoscreenLogo} alt="Logo" style={{ width: '100%', height: 'auto' }} />
                    {/* <h4 className="text-center mb-4">Login</h4> */}
                    <div className="form-floating mb-3 mt-4">
                        <input
                            type="text"
                            className={`form-control ${errors.username ? 'is-invalid' : ''}`}
                            id="floatingUsername"
                            placeholder="Username"
                            name="logininput"
                            value={loginInput}
                            onChange={handleChange}
                        />
                        <label htmlFor="floatingUsername">{t('auth.login.username')}</label>
                        {errors.username && <div className="invalid-feedback">{errors.username}</div>}
                    </div>

                    <div className="form-floating mb-3">
                        <input
                            type="password"
                            className={`form-control ${errors.password ? 'is-invalid' : ''}`}
                            id="floatingPassword"
                            placeholder="Password"
                            name="passwordinput"
                            value={passwordInput}
                            onChange={handleChange}
                        />
                        <label htmlFor="floatingPassword">{t('auth.login.password')}</label>
                        {errors.password && <div className="invalid-feedback">{errors.password}</div>}
                    </div>

                    <h3 className="text-center text-danger mt-4 fs-6">{message}{resendVerificationButton && (<p>If you did not receive the e-mail, click <Link to={`/verify?vid=${verificationId}`}>here</Link> to resend</p>)}</h3>

                    <div className="d-flex justify-content-center align-items-center">
                        <button onClick={handleSubmit} className='btn btn-projectcolored btn-lg'>{t('auth.login.loginButton')}</button>
                    </div>
                    <h4 className='mt-3 text-center fs-6'>{t('auth.login.noAccount')} <Link to="/register" className="loginsignup-link">{t('auth.login.signUpLink')}</Link></h4>
                </form>
                <div className="d-flex justify-content-center align-items-center mx-auto mt-3" style={{ width: '15rem' }}>
                    <img src={euLogo} alt={t('common.euFundedAlt')} className="img-fluid" style={{ maxWidth: '100%', height: 'auto' }} />
                </div>
            </div>
        </div>
    )
}

export default Login