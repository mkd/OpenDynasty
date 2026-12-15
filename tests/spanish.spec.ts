// SPDX-License-Identifier: AGPL-3.0-only
import { expect,test } from '@playwright/test'

test('Spanish guest help, sign-in errors and invitation validation work before starting a world',async({page})=>{
  test.setTimeout(60_000)
  const session=page.waitForResponse('**/api/session')
  await page.goto('/')
  await (await session).finished()
  const press=(name:string)=>page.getByRole('button',{name,exact:true}).press('Enter')
  await press('OpenDynasty menu')
  await press('Language and accessibility')
  await page.getByRole('combobox',{name:'Language',exact:true}).selectOption('es')
  await press('Cerrar')
  await press('Cómo jugar')
  await expect(page.getByRole('dialog')).toContainText('Regístrate durante los 14 días')
  await expect(page.getByRole('dialog')).toContainText('Cómo ganar')
  await press('Cerrar')
  await press('Crear cuenta')
  await expect(page.getByRole('dialog')).toContainText('12 caracteres como mínimo')
  await press('Usar una cuenta existente')
  // An isolated response exercises the UI without creating accounts or
  // consuming login attempts on a server shared by the test suite.
  await page.route('**/api/login',route=>route.fulfill({
    status:401,json:{error:'Incorrect account name or password.'}
  }))
  const form=page.getByRole('dialog')
  await form.getByLabel('Usuario').fill('reader')
  await form.getByLabel('Contraseña').fill('not-a-real-account')
  await form.getByRole('button',{name:'Iniciar sesión'}).press('Enter')
  await expect(form.getByRole('alert')).toHaveText('Nombre de cuenta o contraseña incorrectos.')
  await press('Cerrar')
  await press('Crear sala')
  await expect(page.getByLabel('Tiempo por turno')).toContainText('Sin límite')
  await press('Unirse')
  await page.getByLabel('Código de invitación').fill('ABC')
  await press('Unirse al mundo')
  await expect(page.locator('#notice')).toContainText('Introduce el código de ocho caracteres')
  await press('Individual')
  await page.getByLabel('Buscar civilización').fill('Finlandia')
  await expect(page.getByRole('button',{name:/^Suomi/})).toBeVisible()
})
