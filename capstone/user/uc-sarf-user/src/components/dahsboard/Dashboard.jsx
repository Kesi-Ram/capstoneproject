import { useEffect, useState } from 'react'
import Facilities from './Facilities'
import { logoutRequester } from '../../api/auth'

const API_URL = '/api'

export default function Dashboard({
  onLogout,
  cachedRequests,
  onRequestsLoaded
}) {
  const [requests, setRequests] = useState(cachedRequests ?? [])
  const [requestsLoading, setRequestsLoading] = useState(cachedRequests === null)
  const [requestsError, setRequestsError] = useState('')

  useEffect(() => {
    async function fetchMyRequests() {
      try {
        const response = await fetch(`${API_URL}/requester/requests/my-requests.php`, {
          credentials: 'include',
        })
        const result = await response.json()

        if (!response.ok) {
          throw new Error(result.message || 'Could not load your requests.')
        }

        const latestRequests = result.requests || []
        setRequests(latestRequests)
        onRequestsLoaded(latestRequests)

      } catch (error) {
        setRequestsError(error.message)
      } finally {
        setRequestsLoading(false)
      }
    }

    fetchMyRequests()
  }, [])

    async function logout() {
    try {
      await logoutRequester()
      onLogout()
    } catch (error) {
      alert(error.message)
    }
  }

function formatRequestId(id) {
  return `REQ-${String(id).padStart(6, '0')}`
}

  

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">CAMPUS FACILITY MANAGEMENT SYSTEM</div>
          <h1>Student Activity Request Form</h1>
          <h2>Requests and other informations may load, wait for a short delay</h2>
          <p>On-campus activity request portal prototype</p>
        </div>
        <a className="btn" href="#/sarf">Reserve</a>
      </div>

      <section className="form-section">
        <h2>My SARF Requests</h2>
        <p className="section-sub">Requests submitted in this browser will appear below.</p>

        {requestsLoading && (
          <p className="notice">Loading your requests...</p>
        )}

        {!requestsLoading && requestsError && (
          <p role="alert">{requestsError}</p>
        )}

        {requests.length === 0 ? (
          <p className="notice empty">No SARF requests submitted yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Request ID</th>
                  <th>Activity</th>
                  <th>Venue</th>
                  <th>Schedule</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r.id}>
                    <td>{formatRequestId(r.id)}</td>
                    <td>{r.title}</td>
                    <td>{r.venue}</td>
                    <td>{r.date}</td>
                    <td><span className="status-pill">{r.status}</span></td>
                    <td>
                      <a className="btn btn-small" href={`#/requests/${encodeURIComponent(r.id)}`}>View</a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Facilities />

      <button onClick={logout} className="logout-btn" >Log Out</button>

      <p className="notice">
        for educational demo only 
      </p>
    </>
  )
}