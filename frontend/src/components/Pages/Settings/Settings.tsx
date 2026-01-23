import axios from 'axios';
import React from 'react';
import { updateSettings } from '../../../services/conduit';
import { useStore, useDispatch } from '../../../state/storeHooks';
import { UserSettings } from '../../../types/user';
import { buildGenericFormField } from '../../../types/genericFormField';
import { loadUser, logout } from '../../App/App.slice';
import { GenericForm } from '../../GenericForm/GenericForm';
import { SettingsState, startUpdate, updateErrors, updateField } from './Settings.slice';
import { ContainerPage } from '../../ContainerPage/ContainerPage';

export interface SettingsField {
  name: keyof UserSettings;
  type?: string;
  isTextArea?: true;
  placeholder: string;
}

export function Settings() {
  const { user, errors, updating } = useStore(({ settings }) => settings);
  const dispatch = useDispatch();

  const onUpdateField = (name: string, value: string | number[]) => {
    if (typeof value === 'string') {
      dispatch(updateField({ name: name as keyof SettingsState['user'], value }));
    }
  };

  const onUpdateSettings = async (ev: React.FormEvent) => {
    ev.preventDefault();
    dispatch(startUpdate());
    const result = await updateSettings(user);

    result.match({
      err: (e) => dispatch(updateErrors(e)),
      ok: (u) => {
        dispatch(loadUser(u));
        location.hash = '/';
      },
    });
  };

  const handleLogout = () => {
    delete axios.defaults.headers.Authorization;
    localStorage.removeItem('token');
    dispatch(logout());
    location.hash = '/';
  };

  return (
    <div className='settings-page'>
      <ContainerPage>
        <div className='col-md-6 offset-md-3 col-xs-12'>
          <h1 className='text-xs-center'>Your Settings</h1>

          <GenericForm
            disabled={updating}
            formObject={{ ...user }}
            submitButtonText='Update Settings'
            errors={errors}
            onChange={onUpdateField}
            onSubmit={onUpdateSettings}
            fields={[
              buildGenericFormField({ name: 'image', placeholder: 'URL of profile picture' }),
              buildGenericFormField({ name: 'username', placeholder: 'Your Name' }),
              buildGenericFormField({
                name: 'bio',
                placeholder: 'Short bio about you',
                rows: 8,
                fieldType: 'textarea',
              }),
              buildGenericFormField({ name: 'email', placeholder: 'Email' }),
              buildGenericFormField({ name: 'password', placeholder: 'Password', type: 'password' }),
            ]}
          />

          <hr />
          <button className='btn btn-outline-danger' onClick={handleLogout}>
            Or click here to logout.
          </button>
        </div>
      </ContainerPage>
    </div>
  );
}
