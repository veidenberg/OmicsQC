import React from 'react'
import { useState, useEffect } from 'react'
import { getSingleUserInfo, userUpateEmail, userUpatePassword } from '../services/apiservice'
import { useAuth } from "../auth/AuthContext";
import oncoscreenLogo from "../assets/CVDLINK_logo_banner.png"

var RFC5322Regex = /^[-!#$%&'*+\/0-9=?A-Z^_a-z`{|}~](\.?[-!#$%&'*+\/0-9=?A-Z^_a-z`{|}~])*@[a-zA-Z0-9](-*\.?[a-zA-Z0-9])*\.[a-zA-Z](-?[a-zA-Z0-9])+$/;

function AccountSettings() {
    const [username, setUsername] = useState('')
    const [email, setEmail] = useState('')
    const [name, setName] = useState('')
    const [surname, setSurname] = useState('')
    const [password, setPassword] = useState('')
    const [selectedRole, setSelectedRole] = useState('');
    const [selectedCountry, setselectedCountry] = useState('')
    const [message, setMessage] = useState('')
    const [errors, setErrors] = useState({});

    const [userData, setUserData] = useState('')
    const { user } = useAuth();
    const [editingEmail, setEditingEmail] = useState(false)
    const [editingPassword, setEditingPassword] = useState(false)

    const [newPasswordFirst, setNewPasswordFirst] = useState('')
    const [newPasswordSecond, setNewPasswordSecond] = useState('')
    const [newEmail, setNewEmail] = useState('')

    useEffect(() => {
        document.title = "Account Settings";
        getUserInfo()
    }, []);

    async function getUserInfo() {
        const userinfo = await getSingleUserInfo(user.id)
        console.log(userinfo)
        setUserData(userinfo)
        setEmail('')
        console.log('new email from server', userinfo.email)
        setTimeout(() => setEmail(userinfo.email), 0);
    }

    const handleChange = async e => {
        switch (e.target.name) {
            default: break;
            case 'username': setUsername(e.target.value); break;
            case 'email': setEmail(e.target.value); setNewEmail(e.target.value); break;
            case 'password': setPassword(e.target.value); break;
            case 'roleselect': setSelectedRole(e.target.value); break;
            case 'name': setName(e.target.value); break;
            case 'surname': setSurname(e.target.value); break;
            case 'countryselect': setselectedCountry(e.target.value); break;
            case 'passwordfirst': setNewPasswordFirst(e.target.value); break;
            case 'passwordsecond': setNewPasswordSecond(e.target.value); break;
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

    async function handleSubmit(type) {
        const newErrors = {};

        if (type === 'email') {
            if (!validateEmail(email)) {
                newErrors.email = "Please enter a valid email address.";
            }
        } else if (type === 'password') {
            if (password.length > 64 || password.length < 8) {
                newErrors.password = "Password must be between 8 and 64 characters";
            }

            if (newPasswordFirst.length > 64 || newPasswordFirst.length < 8) {
                newErrors.passwordfirst = "Password must be between 8 and 64 characters";
            }

            if (newPasswordSecond.length > 64 || newPasswordSecond.length < 8) {
                newErrors.passwordsecond = "Password must be between 8 and 64 characters";
            }

            if (newPasswordFirst != newPasswordSecond) {
                newErrors.passmismatch = 'New password mismatch'
            }
        }




        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            return;
        }


        // Clear errors if everything passes
        setErrors({});


        try {
            if (type === 'email') {
                setMessage('Request pending...')
                const request = await userUpateEmail(email)
                setMessage(request.message)
                await getUserInfo()
            } else if (type === 'password') {
                setMessage('Request pending...')
                const request = await userUpatePassword(password,newPasswordFirst)
                setMessage(request.message)
                await getUserInfo()
            }
        } catch (error) {
            console.log(error)
            setMessage('An error has occured with the server.')
        }
        handleEditCancel()
    }

    function handleFieldEdit(fieldname) {
        handleEditCancel()
        setEditingEmail(fieldname === 'email');
        setEditingPassword(fieldname === 'password');
    }

    function handleEditCancel() {
        setEditingEmail(false)
        setEditingPassword(false)
        setPassword('')
        setNewPasswordFirst('')
        setNewPasswordSecond('')
        setEmail(userData.email)
        setErrors({});
    }

    return (
        <div className="page-wrapper-dark-login">
            <div className="center-content-login main-theme-light rounded-5 mt-3 mb-3">
                <form>
                    <img src={oncoscreenLogo} alt="Logo" style={{ width: '100%', height: 'auto' }} />

                    <div className="text-center mb-4">
                        <h4 className="fw-bold">Change Account Settings</h4>
                        <p className="text-muted mb-0">
                            Click the <i className="bi bi-gear-fill"></i> icon to change your settings
                        </p>
                    </div>


                    <div className="mb-3">
                        <small className="text-muted d-block mb-1">Username:</small>
                        <div className="input-group mb-3">
                            <input
                                type="text"
                                id="username"
                                name="username"
                                className={`form-control ${errors.username ? 'is-invalid' : ''}`}
                                value={username}
                                onChange={handleChange}
                                placeholder={userData.username}
                                disabled
                            />
                            {/* <label htmlFor="username">{userData.username}</label> */}
                            {errors.username && <div className="invalid-feedback">{errors.username}</div>}
                        </div>

                        <div className="mb-3">
                            <small className="text-muted d-block mb-1">E-mail address:</small>
                            <div className="input-group">
                                <input
                                    type="email"
                                    id="email"
                                    name="email"
                                    className={`form-control ${errors.email ? 'is-invalid' : ''} ${editingEmail ? 'editing-field' : ''}`}
                                    value={email}
                                    onChange={handleChange}
                                    placeholder={userData.email}
                                    disabled={!editingEmail}
                                />
                                <button type="button" className="input-group-text bg-white" onClick={() => handleFieldEdit('email')}>
                                    <i className="bi bi-gear-fill"></i>
                                </button>
                                {/* <label htmlFor="email">{userData.email}</label> */}
                                {errors.email && <div className="invalid-feedback">{errors.email}</div>}
                            </div>


                        </div>
                        {editingEmail && (<div className="mb-3">
                            <div className="input-group">
                                <button type='button' className='btn btn-projectcolored' onClick={() => handleSubmit('email')}>Save</button>
                                <button type='button' className="btn btn-projectcolored ms-2" onClick={() => handleEditCancel()} >Cancel</button>
                            </div>
                        </div>)}

                        <div className="mb-3">
                            <small className="text-muted d-block mb-1">Current Password</small>
                            <div className="input-group">
                                <input
                                    type="password"
                                    id="password"
                                    name="password"
                                    className={`form-control ${errors.password ? 'is-invalid' : ''} ${editingPassword ? 'editing-field' : ''}`}
                                    value={password}
                                    onChange={handleChange}
                                    placeholder="Password"
                                    disabled={!editingPassword}
                                />
                                <button type="button" className="input-group-text bg-white" onClick={() => handleFieldEdit('password')}>
                                    <i className="bi bi-gear-fill"></i>
                                </button>
                                {errors.password && <div className="invalid-feedback">{errors.password}</div>}
                            </div>
                        </div>

                        {editingPassword && (
                            <div className="mb-3">
                                <small className="text-muted d-block mb-1">New Password:</small>
                                <div className="input-group">
                                    <input
                                        type="password"
                                        id="passwordfirst"
                                        name="passwordfirst"
                                        className={`form-control ${errors.passwordfirst ? 'is-invalid' : ''} ${editingPassword ? 'editing-field' : ''}`}
                                        value={newPasswordFirst}
                                        onChange={handleChange}
                                        placeholder="Type your new password here"
                                        disabled={!editingPassword}
                                    />
                                    {/* <label htmlFor="password">Password</label> */}
                                    {errors.passwordfirst && <div className="invalid-feedback">{errors.passwordfirst}</div>}

                                </div>

                                <small className="text-muted d-block mb-1 mt-2">Repeat Νew Password:</small>
                                <div className="input-group">
                                    <input
                                        type="password"
                                        id="passwordsecond"
                                        name="passwordsecond"
                                        className={`form-control ${errors.passwordsecond ? 'is-invalid' : ''} ${editingPassword ? 'editing-field' : ''}`}
                                        value={newPasswordSecond}
                                        onChange={handleChange}
                                        placeholder="Repeat your new password here"
                                        disabled={!editingPassword}
                                    />
                                    {/* <label htmlFor="password">Password</label> */}
                                    {errors.passwordsecond && <div className="invalid-feedback">{errors.passwordsecond}</div>}
                                </div>
                                {errors.passmismatch && (
                                    <div className="text-danger mt-1">
                                        {errors.passmismatch}
                                    </div>
                                )}
                                <div className="input-group mt-2">
                                    <button type='button' className='btn btn-projectcolored' onClick={() => handleSubmit('password')}>Save</button>
                                    <button type='button' className="btn btn-projectcolored ms-2" onClick={() => handleEditCancel()} >Cancel</button>
                                </div>
                            </div>)}

                        <div className="mb-3">
                            <small className="text-muted d-block mb-1">First Name: </small>
                            <div className="input-group">
                                <input
                                    type="text"
                                    id="name"
                                    name="name"
                                    className={`form-control ${errors.name ? 'is-invalid' : ''}`}
                                    value={name}
                                    onChange={handleChange}
                                    placeholder={userData.firstname}
                                    disabled
                                />
                                {/* <label htmlFor="name">{userData.firstname}</label> */}
                                {errors.name && <div className="invalid-feedback">{errors.name}</div>}
                            </div>
                        </div>

                        <div className="mb-3">
                            <small className="text-muted d-block mb-1">Surname: </small>
                            <div className="input-group">
                                <input
                                    type="text"
                                    id="surname"
                                    name="surname"
                                    className={`form-control ${errors.surname ? 'is-invalid' : ''}`}
                                    value={surname}
                                    onChange={handleChange}
                                    placeholder={userData.lastname}
                                    disabled
                                />
                                {/* <label htmlFor="surname">{userData.lastname}</label> */}
                                {errors.surname && <div className="invalid-feedback">{errors.surname}</div>}
                            </div>
                        </div>

                        <div className="mb-3">
                            <small className="text-muted d-block mb-1">Country: </small>
                            <div className="input-group">
                                <input
                                    type="text"
                                    id="country-select"
                                    name="countryselect"
                                    className="form-control"
                                    value={selectedCountry}
                                    onChange={handleChange}
                                    placeholder={userData.country}
                                    disabled
                                />
                                {/* <label htmlFor="country-select">{userData.country}</label> */}
                            </div>
                        </div>

                        <div className="mb-3">
                            <small className="text-muted d-block mb-1">Role</small>
                            <div className="input-group">
                                <input
                                    type="text"
                                    id="role-select"
                                    name="roleselect"
                                    className="form-control"
                                    value={selectedRole}
                                    placeholder={userData.roles}
                                    onChange={handleChange}
                                    disabled
                                />
                                {/* <label htmlFor="role-select">{userData.roles}</label> */}
                            </div>
                        </div>

                    </div>

                    <h3 className="text-center text-danger mt-4">{message}</h3>

                    {/* <div className="d-flex justify-content-center align-items-center">
                        <button onClick={handleSubmit} className="btn btn-loginlogout btn-lg">Apply Changes</button>
                    </div> */}
                </form>
            </div>
        </div>
    )
}



export default AccountSettings