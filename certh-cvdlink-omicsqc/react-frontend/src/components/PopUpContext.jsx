import React, { createContext, useContext, useState, useMemo, useCallback } from 'react';
import PopUpModal from './PopUpModal';

const PopUpContext = createContext();

export const PopUpProvider = ({ children }) => {
  const [popUpState, setPopUpState] = useState({
    show: false,
    title: '',
    message: ''
  });

  const showPopUp = useCallback((title, message) => {
    setPopUpState({ show: true, title, message });
  }, []);

  const hidePopUp = useCallback(() => {
    setPopUpState({ show: false, title: '', message: '' });
  }, []);

  const value = useMemo(() => ({ showPopUp, hidePopUp }), [showPopUp, hidePopUp]);

  return (
    <PopUpContext.Provider value={value}>
      {children}
      <PopUpModal
        show={popUpState.show}
        title={popUpState.title}
        message={popUpState.message}
        onClose={hidePopUp}
      />
    </PopUpContext.Provider>
  );
};

export const usePopUp = () => {
  const context = useContext(PopUpContext);
  if (!context) {
    throw new Error('usePopUp must be used within PopUpProvider');
  }
  return context;
};