import React from 'react';
import { login } from '../../../services/conduit';
import { dispatchOnCall, store } from '../../../state/store';
import { useStoreWithInitializer, useDispatch } from '../../../state/storeHooks';
import { loadUserIntoApp } from '../../../types/user';
import { buildGenericFormField } from '../../../types/genericFormField';
import { GenericForm } from '../../GenericForm/GenericForm';
import { initializeLogin, LoginState, startLoginIn, updateErrors, updateField } from './Login.slice';
import { ContainerPage } from '../../ContainerPage/ContainerPage';

export function Login() {
  const { errors, loginIn, user } = useStoreWithInitializer(({ login }) => login, dispatchOnCall(initializeLogin()));
  const dispatch = useDispatch();

  const onUpdateField = (name: string, value: string | number[]) => {
    if (typeof value === 'string') {
      dispatch(updateField({ name: name as keyof LoginState['user'], value }));
    }
  };

  const signIn = async (ev: React.FormEvent) => {
    ev.preventDefault();

    if (store.getState().login.loginIn) return;
    dispatch(startLoginIn());

    const { email, password } = store.getState().login.user;
    const result = await login(email, password);

    result.match({
      ok: (user) => {
        location.hash = '#/';
        loadUserIntoApp(user);
      },
      err: (e) => {
        dispatch(updateErrors(e));
      },
    });
  };

  return (
    <div className='auth-page'>
      <ContainerPage>
        <div className='col-md-6 offset-md-3 col-xs-12'>
          <h1 className='text-xs-center'>Sign in</h1>
          <p className='text-xs-center'>
            <a href='/#/register'>Need an account?</a>
          </p>

          <GenericForm
            disabled={loginIn}
            formObject={user}
            submitButtonText='Sign in'
            errors={errors}
            onChange={onUpdateField}
            onSubmit={signIn}
            fields={[
              buildGenericFormField({ name: 'email', placeholder: 'Email' }),
              buildGenericFormField({ name: 'password', placeholder: 'Password', type: 'password' }),
            ]}
          />
        </div>
      </ContainerPage>
    </div>
  );
}
