// hooks/useLocalizedAsset.js
import { useTranslation } from 'react-i18next';

const useLocalizedAsset = (assets) => {
  const { i18n } = useTranslation();
  return assets[i18n.language] || assets.en; // fallback to English
};

export default useLocalizedAsset;