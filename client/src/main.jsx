import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { BrowserRouter, useNavigate } from 'react-router-dom'
import { store } from './app/store.js'
import { Provider, useSelector } from 'react-redux'
import { ClerkProvider } from '@clerk/react'

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY

// Clerk's own widgets (sign-in, user menu, create workspace) follow Projease's palette and theme
const clerkAppearance = (theme) => {
    const dark = theme === 'dark'
    return {
        variables: {
            colorPrimary: dark ? '#6f8cff' : '#2d5bff',
            colorBackground: dark ? '#0e1731' : '#ffffff',
            colorText: dark ? '#eaf0ff' : '#0b1730',
            colorTextSecondary: dark ? '#b7c3e0' : '#3a4863',
            colorInputBackground: dark ? '#070d1c' : '#ffffff',
            colorInputText: dark ? '#eaf0ff' : '#0b1730',
            colorNeutral: dark ? '#eaf0ff' : '#0b1730',
            fontFamily: '"DM Sans", system-ui, sans-serif',
            borderRadius: '0.75rem',
        },
    }
}

// Lives inside the router + store so Clerk can navigate without full page reloads and follow the theme
const AuthProvider = ({ children }) => {
    const navigate = useNavigate()
    const theme = useSelector((state) => state.theme.theme)

    return (
        <ClerkProvider
            publishableKey={PUBLISHABLE_KEY}
            appearance={clerkAppearance(theme)}
            routerPush={(to) => navigate(to)}
            routerReplace={(to) => navigate(to, { replace: true })}
            afterSignOutUrl="/"
        >
            {children}
        </ClerkProvider>
    )
}

const MissingConfig = () => (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, fontFamily: 'system-ui, sans-serif' }}>
        <div style={{ maxWidth: 520 }}>
            <h1 style={{ fontSize: 24, marginBottom: 8 }}>Clerk is not configured</h1>
            <p>Add <code>VITE_CLERK_PUBLISHABLE_KEY</code> (and <code>VITE_BASEURL</code>) to <code>client/.env</code>, then restart the dev server. See <code>client/.env.example</code>.</p>
        </div>
    </div>
)

createRoot(document.getElementById('root')).render(
    PUBLISHABLE_KEY ? (
        <BrowserRouter>
            <Provider store={store}>
                <AuthProvider>
                    <App />
                </AuthProvider>
            </Provider>
        </BrowserRouter>
    ) : (
        <MissingConfig />
    ),
)
