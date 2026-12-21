import React, { useEffect } from 'react'
import { BrowserRouter as Router, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import './App.css'
import Login from './components/Login';
import { AuthProvider } from './auth/AuthContext';
 import Signup from './components/Signup';
import Notfound from './components/Notfound';
import UnderConstruction from './components/UnderConstruction';
import Unauthorized from './components/Unauthorized';
import PublicLanding from './components/PublicLanding';
import ProtectedRoute from './auth/ProtectedRoute'
import { MathJaxContext } from "better-react-mathjax";
import NavTwo from './components/NavTwo';
import './i18n';
import ModelLibrary from './components/ModelLibrary';
import { PopUpProvider } from './components/PopUpContext';
import ModelWorkspace from './components/ModelWorkspace';
import InferenceResultsLibrary from './components/InferenceResultsLibrary';
import InferenceResultsViewer from './components/InferenceResultsViewer';
import { NotificationProvider } from './auth/NotificationContext';
import DataQC from './components/DataQC';

function LegacyDataQCRedirect() {
    const { pathname, search, hash } = useLocation();
    return <Navigate replace to={{ pathname: pathname.replace(/^\/data-qc(?=\/|$)/i, '/external-tools'), search, hash }} />;
}

function App() {
    let location = useLocation();
    return (
        <AuthProvider>
            <NotificationProvider>
                <MathJaxContext>
                    <PopUpProvider>

                        {location.pathname != "/" ? (<NavTwo></NavTwo>) : (<></>)}
                        <div className='route-container'>
                            <Routes>
                                {/* unprotected */}
                                <Route path="/" element={<PublicLanding />}></Route>
                                <Route path="/login" element={<Login />}></Route>
                                <Route path="/register" element={<Signup />}></Route>
                                <Route path='/unauthorized' element={<Unauthorized />}></Route>
                                <Route path='/underconstruction' element={<UnderConstruction />}></Route>



                                {/* end unprotected */}
                                {/* available to all roles */}
                                <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'CLINICIAN', 'RESEARCHER']} />}>



                                </Route>

                                <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'RESEARCHER', 'CLINICIAN']} />}>
                                    <Route path='/models' element={<ModelLibrary />}></Route>
                                    <Route path='/models/:modelId/:modelVersion' element={<ModelWorkspace />}></Route>
                                    <Route path='/external-tools/:toolId?' element={<DataQC />}></Route>
                                    <Route path='/data-qc/:toolId?' element={<LegacyDataQCRedirect />}></Route>
                                    <Route path='/results' element={<InferenceResultsLibrary />}></Route>
                                    <Route path='/results/:taskId' element={<InferenceResultsViewer />}></Route>
                                </Route>
                                <Route element={<ProtectedRoute allowedRoles={['RESEARCHER', 'CLINICIAN']} />}>

                                </Route>
                                <Route element={<ProtectedRoute allowedRoles={['ADMIN', 'CLINICIAN']} />}>


                                </Route>
                                {/* CLINICIAN SPECIFIC */}
                                <Route element={<ProtectedRoute allowedRoles={['CLINICIAN']} />}>



                                </Route>
                                {/* end CLINICIAN specific */}
                                {/* RESEARCHER SPECIFIC */}
                                <Route element={<ProtectedRoute allowedRoles={['RESEARCHER']} />}>

                                </Route>



                                {/* end RESEARCHER SPECIFIC */}
                                {/* ADMIN SPECIFIC */}
                                <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
                                    <Route path='/users' element={<UnderConstruction />}></Route>

                                </Route>

                                <Route path="*" element={<Notfound />}></Route>
                                {/* END ADMIN SPECIFIC */}
                            </Routes>
                        </div>
                    </PopUpProvider>
                </MathJaxContext>
            </NotificationProvider>
        </AuthProvider>
    )
}

export default App
