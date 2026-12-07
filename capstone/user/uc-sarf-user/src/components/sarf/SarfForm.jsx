
import { useEffect, useMemo, useState } from "react";
import { FormContext } from "./FormContext";
import { CheckGroup, Input, RadioGroup, TextArea } from "./fields";
import SupportCard from "./SupportCard";
import DateTimePicker from "./DateTimePicker";

import {
  ACTIVITY_TYPES,
  PARTICIPANTS,
  BMO,
  LMO,
  ITSS,
  ADMIN,
  CHARGES,
  INSURANCE_COLUMNS,
  INSURANCE_ROWS,
} from "../../data/sarfOptions";

import { rangeConflicts } from "../../utils/schedule";
import { clearDraft, loadDraft, saveDraft } from "../../utils/storage";
import { submitSarf } from "../../api/requests";

const API_BASE_URL = "/api";

const EMPTY_FORM = {
  facilityId: "",
  start: "",
  end: "",
  participants: [],
  checklist: [],
  bmo: [],
  lmo: [],
  itss: [],
  admin: [],
  charges: [],
  serviceAgreement: false,
};

export default function SarfForm() {
  // Step 1 = Facility and Schedule
  // Step 2 = SARF Form
  const [formStep, setFormStep] = useState(1);

  const [values, setValues] = useState(() => ({
    ...EMPTY_FORM,
    ...(loadDraft() || {}),
  }));

  const [message, setMessage] = useState(null);
  const [formKey, setFormKey] = useState(0);
  const [submittedRequestId, setSubmittedRequestId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // FACILITIES
  const [facilities, setFacilities] = useState([]);
  const [facilitiesLoading, setFacilitiesLoading] = useState(true);
  const [facilitiesError, setFacilitiesError] = useState("");

  // AVAILABILITY
  const [bookings, setBookings] = useState([]);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [availabilityError, setAvailabilityError] = useState("");
  const [loadedFacilityId, setLoadedFacilityId] = useState("");

  // Load facilities from MySQL through PHP
  useEffect(() => {
    async function loadFacilities() {
      try {
        const response = await fetch(
          `${API_BASE_URL}/shared/facilities/facilities.php`,
          { credentials: "include" }
        );

        if (!response.ok) {
          throw new Error("Could not load facilities.");
        }

        const facilityList = await response.json();

        setFacilities(facilityList);
      } catch (error) {
        setFacilitiesError("Could not load the facility list.");
      } finally {
        setFacilitiesLoading(false);
      }
    }

    loadFacilities();
  }, []);

  // Load reservations for the selected facility
  useEffect(() => {
    let cancelled = false;

    async function loadAvailability() {
      setBookings([]);
      setLoadedFacilityId("");
      setAvailabilityError("");

      if (!values.facilityId) {
        setAvailabilityLoading(false);
        return;
      }

      setAvailabilityLoading(true);

      try {
        const response = await fetch(
          `${API_BASE_URL}/shared/facilities/availability.php?facility_id=${encodeURIComponent(values.facilityId)}`,
          { credentials: "include" }
        );

        if (!response.ok) {
          throw new Error("Could not load facility availability.");
        }

        const bookingRows = await response.json();

        const calendarBookings = bookingRows.map((booking) => {
          return {
            start: new Date(booking.start),
            end: new Date(booking.end),
          };
        });

        if (!cancelled) {
          setBookings(calendarBookings);
          setLoadedFacilityId(String(values.facilityId));
        }
      } catch (error) {
        if (!cancelled) {
          setBookings([]);
          setAvailabilityError(error.message);
        }
      } finally {
        if (!cancelled) {
          setAvailabilityLoading(false);
        }
      }
    }

    loadAvailability();

    return () => {
      cancelled = true;
    };
  }, [values.facilityId]);

  // Keep the existing FormContext for your input components
  const api = useMemo(() => ({
    values,

    setField: (name, value) => {
      setValues((previous) => ({
        ...previous,
        [name]: value,
      }));
    },

    toggleItem: (name, value, force) => {
      setValues((previous) => {
        const list = previous[name] ?? [];
        const has = list.includes(value);
        const next = force ?? !has;

        if (next === has) {
          return previous;
        }

        if (next) {
          return {
            ...previous,
            [name]: [...list, value],
          };
        }

        return {
          ...previous,
          [name]: list.filter((item) => item !== value),
        };
      });
    },
  }), [values]);

  // Get the selected facility's information
  const selectedFacility = facilities.find((facility) => {
    return String(facility.id) === String(values.facilityId);
  });

  function handleFacilityChange(event) {
    const facilityId = event.target.value;

    // Changing the facility clears the old schedule
    // because its availability may be different.
    setValues((previous) => ({
      ...previous,
      facilityId: facilityId,
      start: "",
      end: "",
    }));

    setMessage(null);
  }

  function handleStartChange(value) {
    setValues((previous) => {
      const updatedValues = {
        ...previous,
        start: value,
      };

      if (
        previous.end &&
        new Date(previous.end) <= new Date(value)
      ) {
        updatedValues.end = "";
      }

      return updatedValues;
    });
  }

  function show(type, text) {
    setMessage({ type, text });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function formatDateTime(value) {
    if (!value) {
      return "Not selected";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return value;
    }

    return date.toLocaleString("en-PH", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }

  // Used by BOTH Continue and Submit.
  // This ensures that schedule validation is consistent.
  function getScheduleError() {
    if (!values.facilityId || !selectedFacility) {
      return "Please select a facility first.";
    }

    if (!values.start || !values.end) {
      return "Please select the activity start and end date/time.";
    }

    const start = new Date(values.start);
    const end = new Date(values.end);

    if (
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime())
    ) {
      return "Please select valid activity dates and times.";
    }

    if (end <= start) {
      return "The end date/time must be later than the start date/time.";
    }

    // Preserve the 14-day advance booking requirement.
    const earliestDate = new Date();
    earliestDate.setHours(0, 0, 0, 0);
    earliestDate.setDate(earliestDate.getDate() + 14);

    if (start < earliestDate) {
      return "Reservations must be made at least 14 days in advance.";
    }

    if (availabilityError) {
      return "Could not verify availability. Please try again.";
    }

    if (
      availabilityLoading ||
      loadedFacilityId !== String(values.facilityId)
    ) {
      return "Please wait for the facility availability to load.";
    }

    if (rangeConflicts(bookings, start, end)) {
      return "This schedule overlaps an existing reservation. Please choose another time.";
    }

    return "";
  }

  // STEP 1: Continue to SARF
  function handleContinue() {
    const error = getScheduleError();

    if (error) {
      show("error", error);
      return;
    }

    setMessage(null);
    setFormStep(2);

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // STEP 2: Return to facility selection
  function handleBackToSchedule() {
    setMessage(null);
    setFormStep(1);

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleSaveDraft() {
    saveDraft(values);
    show("ok", "Draft saved.");
  }

  // FINAL SUBMISSION
  async function handleSubmit(event) {
    event.preventDefault();

    if (submitting) {
      return;
    }

    // Check the schedule again before sending to PHP.
    const scheduleError = getScheduleError();

    if (scheduleError) {
      show("error", scheduleError);
      return;
    }

    try {
      setSubmitting(true);

      const result = await submitSarf(values);

      if (!result.requestId) {
        throw new Error(
          "Submission did not return a request ID."
        );
      }

      clearDraft();
      setValues({ ...EMPTY_FORM });
      setFormKey((previous) => previous + 1);

      setFormStep(1);
      setMessage(null);
      setSubmittedRequestId(result.requestId);
    } catch (error) {
      show("error", error.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <FormContext.Provider value={api}>

      <div className="page-heading">
        <h1>
          Student Activity Request Form for On-Campus
        </h1>
      </div>

      {/* STEP INDICATOR */}
      <div className="sarf-step-indicator">
        <div
          className={
            formStep === 1
              ? "sarf-step active"
              : "sarf-step completed"
          }
        >
          <span>1</span>
          Facility & Schedule
        </div>

        <div className="sarf-step-line" />

        <div
          className={
            formStep === 2
              ? "sarf-step active"
              : "sarf-step"
          }
        >
          <span>2</span>
          SARF Details
        </div>
      </div>

      {message && (
        <div
          id="message"
          className={`alert ${message.type}`}
          role="status"
        >
          {message.text}
        </div>
      )}

      {/* ===========================================
          STEP 1: SELECT FACILITY AND SCHEDULE
      =========================================== */}

      {formStep === 1 && (
        <div className="box sarf-schedule-step">

          <div className="sarf-step-heading">
            <h2>Select Facility and Schedule</h2>

            <p>
              Choose your preferred venue, activity date,
              and time before completing the SARF.
            </p>
          </div>

          <div className="sarf-venue-field">
            <label htmlFor="facilityId">
              Venue / Location <em>*</em>
            </label>

            <select
              id="facilityId"
              name="facilityId"
              value={values.facilityId || ""}
              onChange={handleFacilityChange}
              disabled={
                facilitiesLoading ||
                Boolean(facilitiesError)
              }
            >
              <option value="">
                {facilitiesLoading
                  ? "Loading facilities..."
                  : "Select a venue"}
              </option>

              {facilities.map((facility) => (
                <option
                  key={facility.id}
                  value={facility.id}
                >
                  {facility.name}
                </option>
              ))}
            </select>

            {facilitiesError && (
              <small className="error">
                {facilitiesError}
              </small>
            )}
          </div>

          {!values.facilityId && (
            <div className="sarf-schedule-notice">
              Select a venue to view its available
              dates and times.
            </div>
          )}

          {values.facilityId && (
            <div className="sarf-schedule-pickers">

              <h3>Activity Date and Time</h3>

              {availabilityLoading && (
                <p className="muted">
                  Checking facility availability...
                </p>
              )}

              {availabilityError && (
                <p className="error">
                  {availabilityError}
                </p>
              )}

              {!availabilityLoading &&
                !availabilityError &&
                loadedFacilityId ===
                  String(values.facilityId) && (
                  <>
                    <p className="muted">
                      Unavailable time slots are based
                      on existing reservations for this
                      facility.
                    </p>

                    <DateTimePicker
                      label="Start"
                      mode="start"
                      value={values.start}
                      onChange={handleStartChange}
                      bookings={bookings}
                    />

                    <DateTimePicker
                      label="End"
                      mode="end"
                      value={values.end}
                      minValue={values.start}
                      onChange={(value) =>
                        api.setField("end", value)
                      }
                      bookings={bookings}
                    />
                  </>
                )}
            </div>
          )}

          <div className="sarf-schedule-notice">
            Reservations must be made at least
            two weeks before the activity.
            Selecting a schedule does not yet
            submit your reservation.
          </div>

          <div className="form-actions">
            <a className="btn secondary" href="#/">
              Cancel
            </a>

            <div>
              <button
                type="button"
                className="btn secondary"
                onClick={handleSaveDraft}
              >
                Save Draft
              </button>

              {" "}

              <button
                type="button"
                className="btn"
                onClick={handleContinue}
                disabled={facilitiesLoading}
              >
                Continue to SARF →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===========================================
          STEP 2: COMPLETE THE SARF
      =========================================== */}

      {formStep === 2 && (
        <form
          id="sarfForm"
          key={formKey}
          onSubmit={handleSubmit}
        >

          {/* SELECTED SCHEDULE SUMMARY */}
          <section className="box sarf-selected-summary">
            <div className="sarf-summary-heading">
              <h2>Selected Facility & Schedule</h2>

              <button
                type="button"
                className="btn secondary"
                onClick={handleBackToSchedule}
              >
                Change Schedule
              </button>
            </div>

            <div className="sarf-summary-grid">
              <div>
                <label>Facility</label>
                <p>
                  {selectedFacility
                    ? selectedFacility.name
                    : "Not selected"}
                </p>
              </div>

              <div>
                <label>Start</label>
                <p>{formatDateTime(values.start)}</p>
              </div>

              <div>
                <label>End</label>
                <p>{formatDateTime(values.end)}</p>
              </div>
            </div>
          </section>

          {/* PAGE 1 */}
          <div className="box sheet-head">
            <strong>
              VICE PRESIDENT FOR ACADEMICS AND RESEARCH
            </strong>

            <Input
              name="college"
              label="College"
              required
            />
          </div>

          <div className="cols">
            <div className="box txt">
              This SARF is to be used by colleges,
              offices, recognized student organizations,
              student councils and faculty members
              for requesting approval of student
              activities on campus. Submit SARF in
              Triplicate, two (2) weeks prior to
              the start date of the activity.
            </div>

            <div className="box">
              <span className="lb">
                Type of Activity <em>*</em>
              </span>

              <RadioGroup
                name="activityType"
                options={ACTIVITY_TYPES}
                required
              />
            </div>
          </div>

          <div className="cols">
            <div className="col">

              <div className="box">
                <Input
                  name="organization"
                  label="Name of Organization/Office/College"
                  required
                />

                <Input
                  name="title"
                  label="Title of Activity Program"
                  required
                />

                <TextArea
                  name="nature"
                  label="Nature of Activity"
                  required
                />
              </div>

              <div className="box">
                <span className="lb">
                  Participants
                </span>

                <CheckGroup
                  name="participants"
                  options={PARTICIPANTS}
                />

                <Input
                  className="ln mt"
                  name="participantsTotal"
                  label="Estimated Total No of Participants"
                  type="number"
                  min="1"
                  required
                />
              </div>

              <div className="box">
                <Input
                  name="budgetSource"
                  label="Source of Budget"
                />

                <Input
                  name="budget"
                  label="Estimated Total Budget"
                  type="number"
                  min="0"
                  step="0.01"
                />
              </div>

              <div className="box">
                <div className="box-title">
                  IN-CHARGE OF ACTIVITY
                </div>

                <Input
                  name="personName"
                  label="Name"
                  required
                />

                <Input
                  name="personDesignation"
                  label="Designation"
                  required
                />

                <Input
                  name="personContact"
                  label="Contact"
                  required
                />

                <Input
                  name="personEmail"
                  label="Email"
                  type="email"
                  required
                />
              </div>

            </div>
          </div>

          {/* INSURANCE */}
          <div className="box">
            <div className="box-title">
              Amount of insurance per insured
              individual (PhP)
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    {INSURANCE_COLUMNS.map((column) => (
                      <th key={column}>{column}</th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {INSURANCE_ROWS.map(([who, ...amounts]) => (
                    <tr key={who}>
                      <th>{who}</th>

                      {amounts.map((amount, index) => (
                        <td key={index}>
                          {amount}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* PAGE 2 */}
          <div className="page-break" />

          <p className="section-sub">
            Page 2 – Support Requirements.
            Complete only the sections that apply.
          </p>

          <div className="cols">

            <SupportCard
              prefix="bmo"
              title="For BMO Support: (if applicable)"
              venueField
              listLabel="Technical Requirements:"
              options={BMO}
              approver="Personnel In-Charge"
            />

            <SupportCard
              prefix="lmo"
              title="For LMO Support: (if applicable)"
              listLabel="Property Requirements:"
              options={LMO}
              approver="Head, LMO"
            />

            <SupportCard
              prefix="itss"
              title="For ITSS Support: (if applicable)"
              listLabel="Support Requirements:"
              options={ITSS}
              approver="Director"
            />

            <SupportCard
              prefix="admin"
              title="For ADMINISTRATIVE Support: (if applicable)"
              listLabel="Support Requirements:"
              options={ADMIN}
              approver="VP for Admin. and Acad. Services"
            >
              <TextArea
                className="lb mt"
                name="greenBoardText"
                label="Green board posting text / details"
              />
            </SupportCard>
          </div>

          {/* EXISTING FMO SECTION */}
          <div className="box card">
            <div className="card-head">
              For FMO Use:
            </div>

            <div className="fmo">
              <div>
                <span className="lb">
                  Applicable Charges: (if any)
                </span>

                <CheckGroup
                  name="charges"
                  options={CHARGES}
                />

                <Input
                  className="ln mt"
                  name="chargeTotal"
                  label="TOTAL:"
                />
              </div>

              <div>
                <TextArea
                  name="fmoOtherRequirements"
                  label="Other requirements"
                />

                <TextArea
                  name="fmoRemarks"
                  label="Remarks"
                />
              </div>

              <div>
                <div className="box-title">
                  Service Agreement
                </div>

                <p className="txt">
                  I have read and discussed with the
                  Director of FMO the policies and
                  guidelines on the use of UC facilities
                  and accept personal responsibility to
                  abide by them. I understand that the
                  use of UC facilities is contingent
                  upon the approval of the concerned
                  officials. I also understand that
                  there may be additional charges
                  as enumerated here.
                </p>

                <input
                  type="checkbox"
                  name="serviceAgreement"
                  id="serviceAgreement"
                  checked={Boolean(values.serviceAgreement)}
                  onChange={(event) =>
                    api.setField(
                      "serviceAgreement",
                      event.target.checked
                    )
                  }
                  required
                />

                <label htmlFor="serviceAgreement">
                  I agree to the terms and conditions
                </label>
              </div>
            </div>
          </div>

          {/* FINAL ACTIONS */}
          <div className="form-actions">
            <button
              className="btn secondary"
              type="button"
              onClick={handleBackToSchedule}
            >
              ← Back
            </button>

            <div>
              <button
                className="btn secondary"
                type="button"
                onClick={handleSaveDraft}
              >
                Save Draft
              </button>

              {" "}

              <button
                className="btn"
                type="submit"
                disabled={submitting}
              >
                {submitting
                  ? "Submitting..."
                  : "Submit SARF"}
              </button>
            </div>
          </div>

          <p className="notice">
            After submitting, your request will remain
            pending until it is processed by the FMO.
            Print the SARF, collect the required
            physical signatures, and upload the
            signed documents through My Requests.
          </p>
        </form>
      )}

      {/* SUBMISSION SUCCESS MODAL */}
      {submittedRequestId && (
        <div className="submission-overlay">
          <div
            className="submission-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="submission-title"
          >
            <div className="submission-icon">
              ✓
            </div>

            <h2 id="submission-title">
              Request Submitted Successfully!
            </h2>

            <p>
              Your Student Activity Request Form
              has been submitted to the
              Facility Management Office.
            </p>

            <div className="submission-details">
              <span>Request ID</span>

              <strong>
                REQ-
                {String(submittedRequestId).padStart(6, "0")}
              </strong>

              <span>Status</span>
              <strong>Pending</strong>
            </div>

            <div className="submission-actions">
              <button
                type="button"
                className="btn"
                onClick={() => {
                  window.location.hash =
                    `#/requests/${submittedRequestId}?print`;
                }}
              >
                Save / Print PDF
              </button>

              <button
                type="button"
                className="btn secondary"
                onClick={() => {
                  window.location.hash = "#/";
                }}
              >
                Go to My Requests
              </button>
            </div>
          </div>
        </div>
      )}

    </FormContext.Provider>
  );
}
