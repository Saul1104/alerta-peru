import React from 'react';
import { AccessibilityState, ModalType, ProfileState, ScreenId } from '../types';
import { HomePage } from '../pages/home/Inicio';
import { MapPage } from '../pages/map/MapaIncidencias';
import { ProfilePage } from '../pages/profile/MiPerfil';
import { PersonalDataPage } from '../pages/profile/DatosPersonales';
import { ReportHistoryPage } from '../pages/profile/HistorialReportes';
import { PrivacySecurityPage } from '../pages/profile/PrivacidadSeguridad';
import { AccessibilityPage } from '../pages/profile/Accesibilidad';
import { DeleteAccountFlowPage } from '../pages/profile/EliminarCuenta';
import { SystemStatesPage } from '../pages/states/EstadosSistema';

interface Props {
  screen: ScreenId;
  acc: AccessibilityState;
  dual: boolean;
  profile: ProfileState;
  setProfile: React.Dispatch<React.SetStateAction<ProfileState>>;
  setAcc: React.Dispatch<React.SetStateAction<AccessibilityState>>;
  onNavigate: (s: ScreenId) => void;
  onOpenModal: (m: ModalType) => void;
}

export const MainTabsViews: React.FC<Props> = ({
  screen,
  acc,
  dual,
  profile,
  setProfile,
  setAcc,
  onNavigate,
  onOpenModal,
}) => {
  switch (screen) {
    case 'inicio':
      return <HomePage setAcc={setAcc} onNavigate={onNavigate} onOpenModal={onOpenModal} />;
    case 'mapa':
      return <MapPage dual={dual} onNavigate={onNavigate} />;
    case 'perfil':
      return <ProfilePage profile={profile} setAcc={setAcc} onNavigate={onNavigate} onOpenModal={onOpenModal} />;
    case 'datos-personales':
      return <PersonalDataPage profile={profile} setProfile={setProfile} onNavigate={onNavigate} />;
    case 'historial':
      return <ReportHistoryPage dual={dual} onNavigate={onNavigate} />;
    case 'privacidad-seguridad':
      return <PrivacySecurityPage profile={profile} setProfile={setProfile} onNavigate={onNavigate} />;
    case 'accesibilidad':
      return <AccessibilityPage acc={acc} setAcc={setAcc} onNavigate={onNavigate} />;
    case 'ap3-eliminar-1':
    case 'ap3-eliminar-2':
    case 'eliminar-cuenta':
    case 'ap3-eliminar-4':
      return <DeleteAccountFlowPage screen={screen} profile={profile} onNavigate={onNavigate} />;
    default:
      return <SystemStatesPage screen={screen} onNavigate={onNavigate} />;
  }
};
