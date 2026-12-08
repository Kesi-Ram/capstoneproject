
import React, { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import SigninPage from './components/SignInPage/signin'
import Dashboard from './components/main/dashboard/dashboard'
import Requests from './components/main/requests/request'
import Sidebar from './components/main/sidebar/sidebar'
import Schedules from './components/main/scheduleview/schedules'
import { getCurrentUser, signOut } from './api/auth'
import './App.css'

import Forecast from './components/main/forecast/Forecast'


// Get the previously selected theme
function getSavedTheme() {
  if (localStorage.getItem("adminTheme") === "dark") {
    return "dark"
  } else {
    return "light"
  }
}


function App() {
  const queryClient = useQueryClient()
  const [user, setUser] = useState(null)
  const [checking, setChecking] = useState(true)
  const [activePage, setActivePage] = useState('dashboard')
  const [theme, setTheme] = useState(getSavedTheme)


  // Check whether the admin is already logged in
  useEffect(() => {
    getCurrentUser().then((currentUser) => {
      setUser(currentUser)
      setChecking(false)
    })
  }, [])


  // Save the selected theme
  useEffect(() => {
    localStorage.setItem("adminTheme", theme)
  }, [theme])


  // Switch between light and dark mode
  function handleToggleTheme() {
    if (theme === "dark") {
      setTheme("light")
    } else {
      setTheme("dark")
    }
  }


  // Clear cached data when the admin signs out, so the next account
  // cannot see the previous admin's cached reservation information.
  async function handleLogout() {
    await signOut()
    queryClient.clear()
    setUser(null)
    setActivePage('dashboard')
  }

  function handleLogin(loggedInUser) {
    // A new login should always start with a fresh account-specific cache.
    queryClient.clear()
    setUser(loggedInUser)
  }


  // Wait until the login session has been checked
  if (checking) {
    return null
  }


  // Display the sign-in page if there is no user
  if (!user) {
    return <SigninPage onLogin={handleLogin} />
  }


  // Page names for pages that haven't been built yet
  const pageNames = {
    requests: "Requests",
    schedule: "Schedule",
    facilities: "Facilities"
  }


  // Determine which page to display
  let pageContent

  if (activePage === "dashboard") {
    pageContent = <Dashboard user={user} />

  } else if (activePage === "requests") {
    pageContent = <Requests />

} else if (activePage === "schedule") {
  pageContent = <Schedules />

} else if (activePage === "forecast") {
  pageContent = <Forecast />

} else {
    pageContent = (
      <div className="page-placeholder">
        <h1>{pageNames[activePage]}</h1>
        <p>This page hasn't been built yet.</p>
      </div>
    )
  }


  // Display the admin interface
  return (
    <div className="admin-layout" data-theme={theme}>
      <Sidebar
        user={user}
        activePage={activePage}
        onNavigate={setActivePage}
        onLogout={handleLogout}
        theme={theme}
        onToggleTheme={handleToggleTheme}
      />

      <main className="admin-main">
        {pageContent}
      </main>
    </div>
  )
}

export default App
