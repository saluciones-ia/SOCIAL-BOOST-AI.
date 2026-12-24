import { createFileRoute, Link } from "@tanstack/react-router";
import { AppearanceMenu } from "@/components/appearance";
import { BrandLockup } from "@/components/brand";
import { GROK_PROVIDERS, authEnabled, signIn } from "@/lib/auth/client";

export const Route = createFileRoute("/login")({ component: Login });

function Login() {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-5">
        <BrandLockup />
        <AppearanceMenu />
      </header>
      <main className="mx-auto grid max-w-6xl items-center gap-8 px-5 pb-16 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="hidden lg:block">
          <p className="text-xs font-semibold tracking-widest text-violet uppercase">Acceso de la plataforma</p>
          <h1 className="mt-4 max-w-xl font-display text-5xl leading-tight tracking-tight">
            Entra o crea tu cuenta. Sin contraseñas de redes.
          </h1>
          <p className="mt-4 max-w-md text-sm text-mute">
            La primera vez con Google o X crea el usuario de Social Boost AI. Instagram y TikTok se conectan aparte, y
            solo cuando su OAuth oficial esté listo.
          </p>
        </section>
        <div className="card w-full p-6 sm:p-8">
          <p className="text-xs font-semibold tracking-widest text-violet uppercase">Social Boost AI</p>
          <h2 className="mt-3 font-display text-4xl">Entra a tu espacio</h2>
          <p className="mt-3 text-sm text-mute">
            No hay un formulario de registro con contraseña. El alta es este acceso. Nunca pedimos las claves de
            Instagram ni de TikTok.
          </p>
          <div className="mt-6 flex flex-col gap-3">
            {authEnabled ? (
              GROK_PROVIDERS.map((provider) => (
                <button
                  key={provider.providerId}
                  type="button"
                  className="btn btn-primary"
                  onClick={() => void signIn(provider.providerId, { callbackURL: "/app" })}
                >
                  Continuar con {provider.label}
                </button>
              ))
            ) : (
              <p className="text-sm text-mute">El acceso con proveedores está desactivado en este entorno. El panel usa la sesión de desarrollo.</p>
            )}
          </div>
          <Link to="/" className="mt-6 inline-flex min-h-11 items-center text-sm text-mute">
            Volver al inicio
          </Link>
        </div>
      </main>
    </div>
  );
}
