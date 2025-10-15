const fs = require("fs");
const path = require("path");

// Array of all the file objects from my previous response
const files = [
  {
    file_path: "match-me/frontend/package.json",
    file_content: {
      name: "match-me-frontend",
      private: true,
      version: "1.0.0",
      type: "module",
      scripts: {
        dev: "vite",
        build: "tsc && vite build",
        preview: "vite preview",
      },
      dependencies: {
        react: "^18.2.0",
        "react-dom": "^18.2.0",
        "react-router-dom": "^6.8.0",
        axios: "^1.6.0",
      },
      devDependencies: {
        "@types/react": "^18.2.0",
        "@types/react-dom": "^18.2.0",
        "@vitejs/plugin-react": "^4.2.0",
        typescript: "^5.2.0",
        vite: "^5.0.0",
      },
    },
  },
  {
    file_path: "match-me/frontend/tsconfig.json",
    file_content: {
      compilerOptions: {
        target: "ES2020",
        useDefineForClassFields: true,
        lib: ["ES2020", "DOM", "DOM.Iterable"],
        module: "ESNext",
        skipLibCheck: true,
        moduleResolution: "bundler",
        allowImportingTsExtensions: true,
        resolveJsonModule: true,
        isolatedModules: true,
        noEmit: true,
        jsx: "react-jsx",
        strict: true,
        noUnusedLocals: true,
        noUnusedParameters: true,
        noFallthroughCasesInSwitch: true,
      },
      include: ["src"],
      references: [{ path: "./tsconfig.node.json" }],
    },
  },
  {
    file_path: "match-me/frontend/tsconfig.node.json",
    file_content: {
      compilerOptions: {
        composite: true,
        skipLibCheck: true,
        module: "ESNext",
        moduleResolution: "bundler",
        allowSyntheticDefaultImports: true,
      },
      include: ["vite.config.ts"],
    },
  },
  {
    file_path: "match-me/frontend/vite.config.ts",
    file_content:
      "import { defineConfig } from 'vite'\nimport react from '@vitejs/plugin-react'\n\nexport default defineConfig({\n  plugins: [react()],\n  server: {\n    proxy: {\n      '/api': {\n        target: 'http://localhost:8080',\n        changeOrigin: true\n      },\n      '/auth': {\n        target: 'http://localhost:8080',\n        changeOrigin: true\n      }\n    }\n  }\n})",
  },
  {
    file_path: "match-me/frontend/index.html",
    file_content:
      '<!doctype html>\n<html lang="en">\n  <head>\n    <meta charset="UTF-8" />\n    <link rel="icon" type="image/svg+xml" href="/vite.svg" />\n    <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n    <title>match-me | Find Your People</title>\n    <link href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;700&family=Inter:wght@400;500&display=swap" rel="stylesheet">\n  </head>\n  <body>\n    <div id="root"></div>\n    <script type="module" src="/src/main.tsx"></script>\n  </body>\n</html>',
  },
  {
    file_path: "match-me/frontend/src/types/auth.ts",
    file_content:
      "export interface User {\n  id: number;\n  email: string;\n  name?: string;\n  created_at: string;\n  updated_at: string;\n}\n\nexport interface RegisterRequest {\n  email: string;\n  password: string;\n}\n\nexport interface LoginRequest {\n  email: string;\n  password: string;\n}\n\nexport interface AuthResponse {\n  token: string;\n  user: User;\n}\n\nexport interface AuthContextType {\n  user: User | null;\n  token: string | null;\n  login: (email: string, password: string) => Promise<void>;\n  register: (email: string, password: string) => Promise<void>;\n  logout: () => void;\n  isLoading: boolean;\n}",
  },
  {
    file_path: "match-me/frontend/src/services/api.ts",
    file_content:
      "import axios from 'axios';\nimport { RegisterRequest, LoginRequest, AuthResponse, User } from '../types/auth';\n\nconst API_BASE_URL = 'http://localhost:8080';\n\nconst api = axios.create({\n  baseURL: API_BASE_URL,\n});\n\n// Request interceptor to add auth token\napi.interceptors.request.use(\n  (config) => {\n    const token = localStorage.getItem('token');\n    if (token) {\n      config.headers.Authorization = `Bearer ${token}`;\n    }\n    return config;\n  },\n  (error) => {\n    return Promise.reject(error);\n  }\n);\n\n// Response interceptor to handle token expiration\napi.interceptors.response.use(\n  (response) => response,\n  (error) => {\n    if (error.response?.status === 401) {\n      localStorage.removeItem('token');\n      localStorage.removeItem('user');\n      window.location.href = '/login';\n    }\n    return Promise.reject(error);\n  }\n);\n\nexport const authAPI = {\n  register: async (data: RegisterRequest): Promise<AuthResponse> => {\n    const response = await api.post('/auth/register', data);\n    return response.data;\n  },\n\n  login: async (data: LoginRequest): Promise<AuthResponse> => {\n    const response = await api.post('/auth/login', data);\n    return response.data;\n  },\n\n  logout: async (): Promise<void> => {\n    await api.post('/auth/logout');\n  },\n};\n\nexport const userAPI = {\n  getCurrentUser: async (): Promise<User> => {\n    const response = await api.get('/api/protected');\n    return response.data;\n  },\n};\n\nexport default api;",
  },
  {
    file_path: "match-me/frontend/src/contexts/AuthContext.tsx",
    file_content:
      "import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';\nimport { User, AuthContextType } from '../types/auth';\nimport { authAPI } from '../services/api';\n\nconst AuthContext = createContext<AuthContextType | undefined>(undefined);\n\ninterface AuthProviderProps {\n  children: ReactNode;\n}\n\nexport const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {\n  const [user, setUser] = useState<User | null>(null);\n  const [token, setToken] = useState<string | null>(null);\n  const [isLoading, setIsLoading] = useState(true);\n\n  useEffect(() => {\n    const storedToken = localStorage.getItem('token');\n    const storedUser = localStorage.getItem('user');\n\n    if (storedToken && storedUser) {\n      setToken(storedToken);\n      setUser(JSON.parse(storedUser));\n    }\n    setIsLoading(false);\n  }, []);\n\n  const login = async (email: string, password: string) => {\n    try {\n      const response = await authAPI.login({ email, password });\n      setToken(response.token);\n      setUser(response.user);\n      localStorage.setItem('token', response.token);\n      localStorage.setItem('user', JSON.stringify(response.user));\n    } catch (error) {\n      throw error;\n    }\n  };\n\n  const register = async (email: string, password: string) => {\n    try {\n      const response = await authAPI.register({ email, password });\n      setToken(response.token);\n      setUser(response.user);\n      localStorage.setItem('token', response.token);\n      localStorage.setItem('user', JSON.stringify(response.user));\n    } catch (error) {\n      throw error;\n    }\n  };\n\n  const logout = () => {\n    setToken(null);\n    setUser(null);\n    localStorage.removeItem('token');\n    localStorage.removeItem('user');\n    authAPI.logout().catch(console.error);\n  };\n\n  const value: AuthContextType = {\n    user,\n    token,\n    login,\n    register,\n    logout,\n    isLoading,\n  };\n\n  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;\n};\n\nexport const useAuth = (): AuthContextType => {\n  const context = useContext(AuthContext);\n  if (context === undefined) {\n    throw new Error('useAuth must be used within an AuthProvider');\n  }\n  return context;\n};",
  },
  {
    file_path: "match-me/frontend/src/components/common/Button.tsx",
    file_content:
      "import React from 'react';\n\ninterface ButtonProps {\n  children: React.ReactNode;\n  onClick?: () => void;\n  type?: 'button' | 'submit' | 'reset';\n  variant?: 'primary' | 'success' | 'error' | 'default';\n  disabled?: boolean;\n  className?: string;\n}\n\nconst Button: React.FC<ButtonProps> = ({\n  children,\n  onClick,\n  type = 'button',\n  variant = 'default',\n  disabled = false,\n  className = '',\n}) => {\n  const baseClasses = 'btn';\n  const variantClasses = {\n    primary: 'btn-primary',\n    success: 'btn-success',\n    error: 'btn-error',\n    default: '',\n  };\n\n  return (\n    <button\n      type={type}\n      onClick={onClick}\n      disabled={disabled}\n      className={`${baseClasses} ${variantClasses[variant]} ${className}`}\n    >\n      {children}\n    </button>\n  );\n};\n\nexport default Button;",
  },
  {
    file_path: "match-me/frontend/src/components/Login.tsx",
    file_content:
      'import React, { useState } from \'react\';\nimport { useAuth } from \'../contexts/AuthContext\';\nimport Button from \'./common/Button\';\n\ninterface LoginProps {\n  onSwitchToRegister: () => void;\n}\n\nconst Login: React.FC<LoginProps> = ({ onSwitchToRegister }) => {\n  const [email, setEmail] = useState(\'\');\n  const [password, setPassword] = useState(\'\');\n  const [error, setError] = useState(\'\');\n  const [isLoading, setIsLoading] = useState(false);\n  const { login } = useAuth();\n\n  const handleSubmit = async (e: React.FormEvent) => {\n    e.preventDefault();\n    setError(\'\');\n    setIsLoading(true);\n\n    try {\n      await login(email, password);\n    } catch (err: any) {\n      setError(err.response?.data?.error || \'Login failed\');\n    } finally {\n      setIsLoading(false);\n    }\n  };\n\n  return (\n    <div className="login-card">\n      <div className="card-header">\n        <h3>Login to match-me</h3>\n      </div>\n      <form onSubmit={handleSubmit}>\n        <div className="form-group">\n          <label htmlFor="login-email">Email</label>\n          <input\n            type="email"\n            id="login-email"\n            placeholder="Your email"\n            value={email}\n            onChange={(e) => setEmail(e.target.value)}\n            required\n            disabled={isLoading}\n          />\n        </div>\n        <div className="form-group">\n          <label htmlFor="login-password">Password</label>\n          <input\n            type="password"\n            id="login-password"\n            placeholder="Your password"\n            value={password}\n            onChange={(e) => setPassword(e.target.value)}\n            required\n            disabled={isLoading}\n          />\n        </div>\n        {error && (\n          <div style={{ color: \'var(--primary-coral)\', marginBottom: \'1rem\', textAlign: \'center\' }}>\n            {error}\n          </div>\n        )}\n        <Button type="submit" variant="primary" disabled={isLoading} className="w-100">\n          {isLoading ? \'Logging in...\' : \'Login\'}\n        </Button>\n      </form>\n      <p className="register-text">\n        Don\'t have an account?{\' \'}\n        <a href="#" onClick={onSwitchToRegister} className="nav-link">\n          Register here\n        </a>\n      </p>\n    </div>\n  );\n};\n\nexport default Login;',
  },
  {
    file_path: "match-me/frontend/src/components/Register.tsx",
    file_content:
      'import React, { useState } from \'react\';\nimport { useAuth } from \'../contexts/AuthContext\';\nimport Button from \'./common/Button\';\n\ninterface RegisterProps {\n  onSwitchToLogin: () => void;\n}\n\nconst Register: React.FC<RegisterProps> = ({ onSwitchToLogin }) => {\n  const [email, setEmail] = useState(\'\');\n  const [password, setPassword] = useState(\'\');\n  const [confirmPassword, setConfirmPassword] = useState(\'\');\n  const [error, setError] = useState(\'\');\n  const [isLoading, setIsLoading] = useState(false);\n  const { register } = useAuth();\n\n  const handleSubmit = async (e: React.FormEvent) => {\n    e.preventDefault();\n    setError(\'\');\n\n    if (password !== confirmPassword) {\n      setError(\'Passwords do not match\');\n      return;\n    }\n\n    if (password.length < 6) {\n      setError(\'Password must be at least 6 characters long\');\n      return;\n    }\n\n    setIsLoading(true);\n\n    try {\n      await register(email, password);\n    } catch (err: any) {\n      setError(err.response?.data?.error || \'Registration failed\');\n    } finally {\n      setIsLoading(false);\n    }\n  };\n\n  return (\n    <div className="signup-card">\n      <div className="card-header">\n        <h3>Sign Up</h3>\n      </div>\n      <form onSubmit={handleSubmit}>\n        <div className="form-group">\n          <label htmlFor="signup-email">Email</label>\n          <input\n            type="email"\n            id="signup-email"\n            placeholder="Email"\n            value={email}\n            onChange={(e) => setEmail(e.target.value)}\n            required\n            disabled={isLoading}\n          />\n        </div>\n        <div className="form-group">\n          <label htmlFor="signup-password">Password</label>\n          <input\n            type="password"\n            id="signup-password"\n            placeholder="Password"\n            value={password}\n            onChange={(e) => setPassword(e.target.value)}\n            required\n            disabled={isLoading}\n          />\n        </div>\n        <div className="form-group">\n          <label htmlFor="signup-confirm">Confirm Password</label>\n          <input\n            type="password"\n            id="signup-confirm"\n            placeholder="Confirm Password"\n            value={confirmPassword}\n            onChange={(e) => setConfirmPassword(e.target.value)}\n            required\n            disabled={isLoading}\n          />\n        </div>\n        {error && (\n          <div style={{ color: \'var(--primary-coral)\', marginBottom: \'1rem\', textAlign: \'center\' }}>\n            {error}\n          </div>\n        )}\n        <Button type="submit" variant="primary" disabled={isLoading} className="w-100">\n          {isLoading ? \'Creating Account...\' : \'Register\'}\n        </Button>\n      </form>\n      <p className="login-text">\n        Already have an account?{\' \'}\n        <a href="#" onClick={onSwitchToLogin} className="nav-link">\n          Login\n        </a>\n      </p>\n    </div>\n  );\n};\n\nexport default Register;',
  },
  {
    file_path: "match-me/frontend/src/components/ProtectedRoute.tsx",
    file_content:
      "import React from 'react';\nimport { Navigate } from 'react-router-dom';\nimport { useAuth } from '../contexts/AuthContext';\n\ninterface ProtectedRouteProps {\n  children: React.ReactNode;\n}\n\nconst ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {\n  const { user, isLoading } = useAuth();\n\n  if (isLoading) {\n    return (\n      <div style={{ \n        display: 'flex', \n        justifyContent: 'center', \n        alignItems: 'center', \n        height: '100vh',\n        background: 'var(--warm-white)'\n      }}>\n        <div>Loading...</div>\n      </div>\n    );\n  }\n\n  if (!user) {\n    return <Navigate to=\"/login\" replace />;\n  }\n\n  return <>{children}</>;\n};\n\nexport default ProtectedRoute;",
  },
  {
    file_path: "match-me/frontend/src/App.tsx",
    file_content:
      'import React, { useState } from \'react\';\nimport { BrowserRouter as Router, Routes, Route, Navigate } from \'react-router-dom\';\nimport { AuthProvider, useAuth } from \'./contexts/AuthContext\';\nimport Login from \'./components/Login\';\nimport Register from \'./components/Register\';\nimport ProtectedRoute from \'./components/ProtectedRoute\';\nimport \'./styles/globals.css\';\n\nconst AuthScreen: React.FC = () => {\n  const [isLogin, setIsLogin] = useState(true);\n\n  return (\n    <div id="screen-login" className="screen active">\n      {isLogin ? (\n        <Login onSwitchToRegister={() => setIsLogin(false)} />\n      ) : (\n        <Register onSwitchToLogin={() => setIsLogin(true)} />\n      )}\n    </div>\n  );\n};\n\nconst Dashboard: React.FC = () => {\n  const { user, logout } = useAuth();\n\n  return (\n    <div>\n      <header>\n        <div className="container header-content">\n          <div className="logo">match-me</div>\n          <nav>\n            <ul>\n              <li><a href="#" className="nav-link">Discover</a></li>\n              <li><a href="#" className="nav-link">Connections</a></li>\n              <li><a href="#" className="nav-link">Messages</a></li>\n              <li>\n                <a \n                  href="#" \n                  className="nav-link" \n                  onClick={(e) => {\n                    e.preventDefault();\n                    logout();\n                  }}\n                >\n                  Logout\n                </a>\n              </li>\n            </ul>\n          </nav>\n          <div className="profile-menu">\n            <div className="profile-toggle">\n              <div className="avatar">\n                {user?.name ? user.name.charAt(0).toUpperCase() : \'ME\'}\n              </div>\n              <div className="username">\n                {user?.name || \'Profile\'}\n              </div>\n            </div>\n          </div>\n        </div>\n      </header>\n      <main className="container">\n        <div style={{ \n          textAlign: \'center\', \n          padding: \'4rem\',\n          background: \'var(--pure-white)\',\n          border: \'var(--border)\',\n          boxShadow: \'var(--shadow)\',\n          borderRadius: \'var(--radius)\'\n        }}>\n          <h1>Welcome to match-me, {user?.name || user?.email}!</h1>\n          <p>Your dashboard is under construction. Complete your profile to start matching!</p>\n          <button \n            className="btn btn-primary"\n            onClick={() => {\n              // Navigate to profile setup\n            }}\n          >\n            Complete Profile\n          </button>\n        </div>\n      </main>\n    </div>\n  );\n};\n\nconst AppRoutes: React.FC = () => {\n  const { user } = useAuth();\n\n  return (\n    <Routes>\n      <Route \n        path="/login" \n        element={user ? <Navigate to="/dashboard" replace /> : <AuthScreen />} \n      />\n      <Route \n        path="/register" \n        element={user ? <Navigate to="/dashboard" replace /> : <AuthScreen />} \n      />\n      <Route \n        path="/dashboard" \n        element={\n          <ProtectedRoute>\n            <Dashboard />\n          </ProtectedRoute>\n        } \n      />\n      <Route path="/" element={<Navigate to={user ? "/dashboard" : "/login"} replace />} />\n    </Routes>\n  );\n};\n\nconst App: React.FC = () => {\n  return (\n    <AuthProvider>\n      <Router>\n        <AppRoutes />\n      </Router>\n    </AuthProvider>\n  );\n};\n\nexport default App;',
  },
  {
    file_path: "match-me/frontend/src/styles/globals.css",
    file_content:
      "/* Base styles that apply to all modules */\n:root {\n  --warm-white: #f9f5eb;\n  --pure-white: #ffffff;\n  --text-black: #2d2d2d;\n  --primary-coral: #ff9e6d;\n  --secondary-mint: #a3d8c4;\n  --accent-pink: #fecdd3;\n  --border-black: #2d2d2d;\n  --shadow: 8px 8px 0px var(--border-black);\n  --shadow-pressed: 4px 4px 0px var(--border-black);\n  --border: 2px solid var(--border-black);\n  --radius: 4px;\n  --light-gray: #f0f0f0;\n}\n\n* {\n  margin: 0;\n  padding: 0;\n  box-sizing: border-box;\n}\n\nbody {\n  font-family: 'Inter', sans-serif;\n  background-color: var(--warm-white);\n  color: var(--text-black);\n  line-height: 1.6;\n}\n\nh1,\nh2,\nh3,\nh4 {\n  font-family: 'Figtree', sans-serif;\n  font-weight: 700;\n}\n\n.container {\n  max-width: 1100px;\n  margin: 0 auto;\n  padding: 40px 20px;\n}\n\nheader {\n  background-color: var(--pure-white);\n  border-bottom: var(--border);\n  padding: 16px 0;\n  position: sticky;\n  top: 0;\n  z-index: 100;\n}\n\n.header-content {\n  display: flex;\n  justify-content: space-between;\n  align-items: center;\n}\n\n.logo {\n  font-family: 'Figtree', sans-serif;\n  font-weight: 700;\n  font-size: 1.8rem;\n  color: var(--text-black);\n}\n\nnav {\n  display: flex;\n  justify-content: center;\n  flex: 1;\n}\n\nnav ul {\n  display: flex;\n  list-style: none;\n  gap: 32px;\n  align-items: center;\n  margin: 0;\n  padding: 0;\n}\n\nnav a {\n  text-decoration: none;\n  color: var(--text-black);\n  font-weight: 500;\n  padding: 4px 0;\n  border: none;\n  background-color: transparent;\n  box-shadow: none;\n  position: relative;\n  transition: color 0.2s ease;\n}\n\nnav a:hover,\nnav a.active {\n  background-color: transparent;\n  box-shadow: none;\n  transform: none;\n  color: var(--primary-coral);\n}\n\nnav a:hover::after,\nnav a.active::after {\n  content: '';\n  position: absolute;\n  bottom: 0;\n  left: 0;\n  width: 100%;\n  height: 2px;\n  background-color: var(--primary-coral);\n}\n\n.profile-menu {\n  display: flex;\n  align-items: center;\n  gap: 12px;\n}\n\n.profile-toggle {\n  display: flex;\n  align-items: center;\n  gap: 12px;\n  cursor: pointer;\n}\n\n.avatar {\n  width: 40px;\n  height: 40px;\n  border-radius: 50%;\n  background-color: var(--secondary-mint);\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  font-weight: bold;\n  font-size: 16px;\n  border: 1px solid var(--border-black);\n  cursor: pointer;\n  transition: all 0.2s ease;\n  overflow: hidden;\n}\n\n.avatar:hover {\n  background-color: var(--primary-coral);\n}\n\n.username {\n  font-weight: 500;\n  color: var(--text-black);\n}\n\n.btn {\n  display: inline-block;\n  padding: 8px 16px;\n  border: var(--border);\n  background: var(--pure-white);\n  font-weight: 600;\n  cursor: pointer;\n  box-shadow: var(--shadow);\n  text-decoration: none;\n  color: var(--text-black);\n  transition: all 0.2s ease;\n  font-family: 'Inter', sans-serif;\n}\n\n.btn:hover {\n  box-shadow: var(--shadow-pressed);\n  transform: translate(2px, 2px);\n}\n\n.btn-primary {\n  background: var(--primary-coral);\n}\n\n.btn-success {\n  background: var(--secondary-mint);\n}\n\n.btn-error {\n  background: var(--accent-pink);\n}\n\n.btn:disabled {\n  opacity: 0.6;\n  cursor: not-allowed;\n}\n\n.btn:disabled:hover {\n  box-shadow: var(--shadow);\n  transform: none;\n}\n\n.w-100 {\n  width: 100%;\n}\n\n.card {\n  background: var(--pure-white);\n  border: var(--border);\n  box-shadow: var(--shadow);\n  border-radius: var(--radius);\n  padding: 20px;\n  margin-bottom: 20px;\n}\n\n.card-header {\n  padding-bottom: 16px;\n  margin-bottom: 16px;\n  border-bottom: var(--border);\n}\n\n.form-group {\n  margin-bottom: 20px;\n}\n\nlabel {\n  display: block;\n  margin-bottom: 8px;\n  font-weight: 500;\n}\n\ninput,\ntextarea,\nselect {\n  width: 100%;\n  padding: 12px 16px;\n  border: var(--border);\n  font-family: 'Inter', sans-serif;\n}\n\ninput:focus {\n  outline: none;\n  box-shadow: 0 0 0 2px var(--primary-coral);\n}\n\n.screen {\n  display: none;\n}\n\n.screen.active {\n  display: block;\n}\n\n/* Login/Signup specific styles */\n#screen-login.active {\n  position: relative;\n  min-height: calc(100vh - 80px);\n  width: 100%;\n}\n\n.login-card, .signup-card {\n  background-color: var(--pure-white);\n  border: var(--border);\n  box-shadow: var(--shadow);\n  border-radius: var(--radius);\n  position: absolute;\n  top: 50%;\n  left: 50%;\n  transform: translate(-50%, -50%);\n  width: 100%;\n  max-width: 400px;\n  margin: 0 auto;\n  padding: 24px;\n}\n\n.login-card .card-header, .signup-card .card-header {\n  padding-bottom: 16px;\n  margin-bottom: 16px;\n  border-bottom: var(--border);\n  text-align: center;\n}\n\n.login-card .card-header h3, .signup-card .card-header h3 {\n  font-family: 'Figtree', sans-serif;\n  font-weight: 700;\n  font-size: 1.5rem;\n  margin: 0;\n}\n\n.login-card .btn, .signup-card .btn {\n  padding: 16px 32px;\n  width: 100%;\n  font-size: 1.1rem;\n}\n\n.register-text, .login-text {\n  text-align: center;\n  margin-top: 1rem;\n  font-size: 0.9rem;\n}\n\n.register-text a, .login-text a {\n  color: var(--primary-coral);\n  text-decoration: none;\n  font-weight: 500;\n}\n\n.register-text a:hover, .login-text a:hover {\n  text-decoration: underline;\n}",
  },
  {
    file_path: "match-me/frontend/src/main.tsx",
    file_content:
      "import React from 'react';\nimport ReactDOM from 'react-dom/client';\nimport App from './App';\n\nReactDOM.createRoot(document.getElementById('root')!).render(\n  <React.StrictMode>\n    <App />\n  </React.StrictMode>,\n);",
  },
  {
    file_path: "match-me/frontend/README.md",
    file_content:
      "# Match-Me Frontend\n\nReact + TypeScript frontend for the Match-Me application.\n\n## Setup Instructions\n\n### Prerequisites\n- Node.js 18+ \n- npm or yarn\n- Backend server running on port 8080\n\n### Installation\n\n1. Install dependencies:\n```bash\ncd match-me/frontend\nnpm install\n```\n\n2. Start the development server:\n```bash\nnpm run dev\n```\n\n3. Open your browser to `http://localhost:5173`\n\n### Building for Production\n\n```bash\nnpm run build\n```\n\n## Features Implemented\n\n- ✅ React 18 with TypeScript\n- ✅ React Router for navigation\n- ✅ Authentication context with JWT\n- ✅ Login/Register components with form validation\n- ✅ Protected routes\n- ✅ Responsive design matching the UI prototype\n- ✅ Axios API client with interceptors\n- ✅ Error handling and loading states\n\n## Project Structure\n\n```\nfrontend/\n├── src/\n│   ├── components/         # React components\n│   │   ├── common/        # Reusable components\n│   │   ├── Login.tsx      # Login form\n│   │   ├── Register.tsx   # Registration form\n│   │   └── ProtectedRoute.tsx\n│   ├── contexts/          # React contexts\n│   │   └── AuthContext.tsx\n│   ├── services/          # API services\n│   │   └── api.ts\n│   ├── types/             # TypeScript types\n│   │   └── auth.ts\n│   ├── styles/            # CSS styles\n│   │   └── globals.css\n│   ├── App.tsx            # Main app component\n│   └── main.tsx           # Entry point\n├── package.json\n├── tsconfig.json\n└── vite.config.ts\n```\n\n## API Integration\n\nThe frontend integrates with the Go backend running on `http://localhost:8080`:\n\n- `POST /auth/register` - User registration\n- `POST /auth/login` - User login\n- `POST /auth/logout` - User logout\n- `GET /api/protected` - Protected route test\n\n## Development\n\nThe development server includes a proxy to the backend API, so API calls to `/api/*` and `/auth/*` are automatically forwarded to `http://localhost:8080`.",
  },
  // ... include all other file objects
  {
    file_path: "match-me/backend/middleware/cors.go",
    file_content:
      'package middleware\n\nimport (\n\t"time"\n\n\t"github.com/gin-gonic/gin"\n)\n\nfunc CORSMiddleware() gin.HandlerFunc {\n\treturn func(c *gin.Context) {\n\t\tc.Header("Access-Control-Allow-Origin", "http://localhost:5173")\n\t\tc.Header("Access-Control-Allow-Credentials", "true")\n\t\tc.Header("Access-Control-Allow-Headers", "Content-Type, Content-Length, Accept-Encoding, X-CSRF-Token, Authorization, accept, origin, Cache-Control, X-Requested-With")\n\t\tc.Header("Access-Control-Allow-Methods", "POST, OPTIONS, GET, PUT, DELETE")\n\n\t\tif c.Request.Method == "OPTIONS" {\n\t\t\tc.AbortWithStatus(204)\n\t\t\treturn\n\t\t}\n\n\t\tc.Next()\n\t}\n}',
  },
  {
    file_path: "match-me/backend/routes/routes.go",
    file_content:
      'package routes\n\nimport (\n\t"matchme/backend/config"\n\t"matchme/backend/handlers"\n\t"matchme/backend/middleware"\n\n\t"github.com/gin-gonic/gin"\n\t"gorm.io/gorm"\n)\n\nfunc SetupRoutes(r *gin.Engine, db *gorm.DB) {\n    cfg := config.Load()\n    \n    // Add CORS middleware\n    r.Use(middleware.CORSMiddleware())\n    \n    // Public routes\n    auth := r.Group("/auth")\n    {\n        auth.POST("/register", handlers.Register)\n        auth.POST("/login", handlers.Login)\n        auth.POST("/logout", handlers.Logout)\n    }\n\n    // Development-only routes\n    if cfg.Environment == "development" {\n        dev := r.Group("/dev")\n        {\n            dev.POST("/reset-db", handlers.ResetDatabase)\n            dev.POST("/backup-db", handlers.BackupDatabase)\n            dev.GET("/db-info", handlers.GetDatabaseInfo)\n        }\n    }\n\n    // Protected routes\n    protected := r.Group("/api")\n    protected.Use(middleware.AuthMiddleware())\n    {\n        protected.GET("/protected", handlers.ProtectedRoute)\n        // Add other protected routes here\n    }\n\n    // Health check\n    r.GET("/health", func(c *gin.Context) {\n        c.JSON(200, gin.H{\n            "status":      "ok",\n            "environment": cfg.Environment,\n            "database":    "connected",\n        })\n    })\n}',
  },
  {
    file_path: "match-me/frontend/src/services/api.ts",
    file_content:
      "import axios from 'axios';\nimport { RegisterRequest, LoginRequest, AuthResponse, User } from '../types/auth';\n\nconst API_BASE_URL = 'http://localhost:8080';\n\nconst api = axios.create({\n  baseURL: API_BASE_URL,\n  timeout: 10000,\n  headers: {\n    'Content-Type': 'application/json',\n  },\n});\n\n// Request interceptor to add auth token\napi.interceptors.request.use(\n  (config) => {\n    const token = localStorage.getItem('token');\n    if (token) {\n      config.headers.Authorization = `Bearer ${token}`;\n    }\n    console.log('API Request:', config.method?.toUpperCase(), config.url);\n    return config;\n  },\n  (error) => {\n    console.error('API Request Error:', error);\n    return Promise.reject(error);\n  }\n);\n\n// Response interceptor to handle errors\napi.interceptors.response.use(\n  (response) => {\n    console.log('API Response:', response.status, response.config.url);\n    return response;\n  },\n  (error) => {\n    console.error('API Response Error:', {\n      url: error.config?.url,\n      status: error.response?.status,\n      data: error.response?.data,\n      message: error.message\n    });\n    \n    if (error.response?.status === 401) {\n      localStorage.removeItem('token');\n      localStorage.removeItem('user');\n      window.location.href = '/login';\n    }\n    return Promise.reject(error);\n  }\n);\n\nexport const authAPI = {\n  register: async (data: RegisterRequest): Promise<AuthResponse> => {\n    const response = await api.post('/auth/register', data);\n    return response.data;\n  },\n\n  login: async (data: LoginRequest): Promise<AuthResponse> => {\n    const response = await api.post('/auth/login', data);\n    return response.data;\n  },\n\n  logout: async (): Promise<void> => {\n    await api.post('/auth/logout');\n  },\n};\n\nexport const userAPI = {\n  getCurrentUser: async (): Promise<User> => {\n    const response = await api.get('/api/protected');\n    return response.data;\n  },\n};\n\nexport default api;",
  },
  {
    file_path: "match-me/frontend/src/components/Login.tsx",
    file_content:
      "import React, { useState } from 'react';\nimport { useAuth } from '../contexts/AuthContext';\nimport Button from './common/Button';\n\ninterface LoginProps {\n  onSwitchToRegister: () => void;\n}\n\nconst Login: React.FC<LoginProps> = ({ onSwitchToRegister }) => {\n  const [email, setEmail] = useState('');\n  const [password, setPassword] = useState('');\n  const [error, setError] = useState('');\n  const [isLoading, setIsLoading] = useState(false);\n  const { login } = useAuth();\n\n  const handleSubmit = async (e: React.FormEvent) => {\n    e.preventDefault();\n    setError('');\n    setIsLoading(true);\n\n    try {\n      console.log('Attempting login with:', { email });\n      await login(email, password);\n      console.log('Login successful');\n    } catch (err: any) {\n      console.error('Login error:', err);\n      const errorMessage = err.response?.data?.error \n        || err.message \n        || 'Login failed. Please check your credentials and try again.';\n      setError(errorMessage);\n    } finally {\n      setIsLoading(false);\n    }\n  };\n\n  return (\n    <div className=\"login-card\">\n      <div className=\"card-header\">\n        <h3>Login to match-me</h3>\n      </div>\n      <form onSubmit={handleSubmit}>\n        <div className=\"form-group\">\n          <label htmlFor=\"login-email\">Email</label>\n          <input\n            type=\"email\"\n            id=\"login-email\"\n            placeholder=\"Your email\"\n            value={email}\n            onChange={(e) => setEmail(e.target.value)}\n            required\n            disabled={isLoading}\n          />\n        </div>\n        <div className=\"form-group\">\n          <label htmlFor=\"login-password\">Password</label>\n          <input\n            type=\"password\"\n            id=\"login-password\"\n            placeholder=\"Your password\"\n            value={password}\n            onChange={(e) => setPassword(e.target.value)}\n            required\n            disabled={isLoading}\n          />\n        </div>\n        {error && (\n          <div style={{ \n            color: 'var(--primary-coral)', \n            marginBottom: '1rem', \n            textAlign: 'center',\n            padding: '8px',\n            background: 'rgba(255, 158, 109, 0.1)',\n            borderRadius: '4px'\n          }}>\n            {error}\n          </div>\n        )}\n        <Button type=\"submit\" variant=\"primary\" disabled={isLoading} className=\"w-100\">\n          {isLoading ? 'Logging in...' : 'Login'}\n        </Button>\n      </form>\n      <p className=\"register-text\">\n        Don't have an account?{' '}\n        <a href=\"#\" onClick={onSwitchToRegister} className=\"nav-link\">\n          Register here\n        </a>\n      </p>\n    </div>\n  );\n};\n\nexport default Login;",
  },
  {
    file_path: "match-me/backend/test_api.sh",
    file_content:
      '#!/bin/bash\n\n# Colors for output\nRED=\'\\033[0;31m\'\nGREEN=\'\\033[0;32m\'\nYELLOW=\'\\033[1;33m\'\nNC=\'\\033[0m\' # No Color\n\necho -e "${YELLOW}Testing Backend API Endpoints...${NC}\\n"\n\n# Test health endpoint\necho -e "${YELLOW}1. Testing health endpoint...${NC}"\ncurl -s http://localhost:8080/health | jq .\necho ""\n\n# Test registration\necho -e "${YELLOW}2. Testing registration...${NC}"\nREGISTER_RESPONSE=$(curl -s -X POST http://localhost:8080/auth/register \\\n  -H "Content-Type: application/json" \\\n  -d \'{"email":"test@example.com","password":"password123"}\')\n\necho "$REGISTER_RESPONSE" | jq .\n\n# Check if registration was successful\nif echo "$REGISTER_RESPONSE" | jq -e \'.token\' > /dev/null; then\n    echo -e "${GREEN}✓ Backend registration successful${NC}"\n    TOKEN=$(echo "$REGISTER_RESPONSE" | jq -r \'.token\')\n    \n    # Test protected route\n    echo -e "\\n${YELLOW}3. Testing protected route...${NC}"\n    PROTECTED_RESPONSE=$(curl -s -X GET http://localhost:8080/api/protected \\\n      -H "Authorization: Bearer $TOKEN")\n    echo "$PROTECTED_RESPONSE" | jq .\nelse\n    echo -e "${RED}✗ Backend registration failed${NC}"\n    echo -e "${YELLOW}Check if:"\n    echo "- Database is running"\n    echo "- Database migrations have run"\n    echo "- Server started properly"\n    echo -e "${NC}"\nfi\n\necho ""',
  },
  {
    file_path: "match-me/frontend/vite.config.ts",
    file_content:
      "import { defineConfig } from 'vite'\nimport react from '@vitejs/plugin-react'\n\nexport default defineConfig({\n  plugins: [react()],\n  server: {\n    port: 5173,\n    proxy: {\n      '/api': {\n        target: 'http://localhost:8080',\n        changeOrigin: true,\n        secure: false,\n      },\n      '/auth': {\n        target: 'http://localhost:8080',\n        changeOrigin: true,\n        secure: false,\n      }\n    }\n  }\n})",
  },
];

files.forEach((file) => {
  const fullPath = path.join(__dirname, file.file_path);
  const dir = path.dirname(fullPath);

  // Create directory if it doesn't exist
  fs.mkdirSync(dir, { recursive: true });

  // Write file content
  fs.writeFileSync(
    fullPath,
    typeof file.file_content === "string"
      ? file.file_content
      : JSON.stringify(file.file_content, null, 2)
  );
});

console.log("Frontend files created successfully!");
