
/* =========================================
   VOICEREPORT AI - COMPLETE JAVASCRIPT
========================================= */

const API_URL = "http://127.0.0.1:8000/api/report";

// Separate transcription server
const TRANSCRIBE_API_URL = "http://127.0.0.1:8001/api/transcribe";

const STORAGE_KEY = "voiceReportAI_reports";

let reports = [];
let recognition = null;
let isRecording = false;
let reportChart = null;
let professionChart = null;
let currentReportId = null;

window.voiceReportUsed = false;


/* =========================================
   HELPER FUNCTIONS
========================================= */

function $(id) {
    return document.getElementById(id);
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, function (char) {
        return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        }[char];
    });
}

function showMessage(message) {
    alert(message);
}

function formatDate(date) {
    return new Date(date).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function formatList(items) {
    if (!items || !items.length) {
        return "<p>Not specified.</p>";
    }

    if (typeof items === "string") {
        items = items.split("\n").filter(Boolean);
    }

    return `
        <ul>
            ${items.map(item => `<li>${escapeHTML(item)}</li>`).join("")}
        </ul>
    `;
}


/* =========================================
   LOCAL STORAGE
========================================= */

function loadReports() {

    try {
        const saved = localStorage.getItem(STORAGE_KEY);

        reports = saved ? JSON.parse(saved) : [];

        if (!Array.isArray(reports)) {
            reports = [];
        }

    } catch (error) {
        console.error("Storage error:", error);
        reports = [];
    }

}

function saveReports() {

    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(reports)
        );
    } catch (error) {
        console.error("Could not save reports:", error);
        showMessage("Unable to save reports in browser storage.");
    }

}


/* =========================================
   NORMALIZE REPORT DATA
========================================= */

function normalizeReport(data) {

    const report = data.report || data;

    function toArray(value) {

        if (!value) return [];

        if (Array.isArray(value)) return value;

        if (typeof value === "string") {
            return value.split("\n").filter(Boolean);
        }

        return [String(value)];
    }

    return {

        id: report.id || Date.now(),

        title:
            report.title ||
            report.report_title ||
            "Professional Report",

        profession:
            report.profession ||
            $("profession").value,

        date:
            report.date ||
            new Date().toISOString(),

        summary:
            report.summary ||
            report.executive_summary ||
            "",

        details: toArray(
            report.details ||
            report.key_details
        ),

        findings: toArray(
            report.findings ||
            report.observations
        ),

        issues: toArray(
            report.issues
        ),

        nextActions: toArray(
            report.nextActions ||
            report.next_actions ||
            report.next_action
        ),

        followupCompleted: false,

        voice: window.voiceReportUsed === true

    };

}


/* =========================================
   DASHBOARD DATE
========================================= */

function updateCurrentDate() {

    if (!$("currentDate")) return;

    $("currentDate").textContent =
        new Date().toLocaleDateString("en-IN", {
            weekday: "short",
            day: "numeric",
            month: "short",
            year: "numeric"
        });

}


/* =========================================
   DASHBOARD STATISTICS
========================================= */

function updateDashboard() {

    $("totalReports").textContent = reports.length;

    $("voiceReports").textContent =
        reports.filter(report => report.voice).length;

    let pending = 0;
    let completed = 0;

    reports.forEach(report => {

        if (report.followupCompleted) {
            completed++;
        } else if (report.nextActions.length > 0) {
            pending++;
        }

    });

    $("pendingReports").textContent = pending;

    $("completedReports").textContent = completed;

}


/* =========================================
   AI REPORT GENERATION
========================================= */

async function generateReport() {

    const profession = $("profession").value;

    const title =
        $("reportTitle").value.trim() ||
        profession + " Report";

    const transcript = $("transcript").value.trim();

    const button = $("generateBtn");

    if (!transcript) {

        showMessage("Please enter your work details first.");

        return;

    }

    button.disabled = true;

    button.textContent = "Generating AI Report...";

    $("result").innerHTML = `
        <div class="empty-state">
            <div class="empty-icon">✦</div>
            <h3>AI is generating your report</h3>
            <p>Please wait while your information is processed.</p>
        </div>
    `;

    try {

        const response = await fetch(API_URL, {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({

                transcript:
                    "Profession: " + profession +
                    "\nReport Title: " + title +
                    "\nWork Details: " + transcript

            })

        });

        const data = await response.json();

        if (!response.ok) {

            throw new Error(
                data.detail || "Report generation failed."
            );

        }

        const report = normalizeReport(data);

        report.id = Date.now();

        report.title = report.title || title;

        report.profession = profession;

        report.sourceTranscript = transcript;

        report.date = new Date().toISOString();

        reports.unshift(report);

        saveReports();

        refreshApplication();

        displayReport(report);

        window.voiceReportUsed = false;

        showMessage("AI Report generated successfully!");

    } catch (error) {

        console.error("Report error:", error);

        $("result").innerHTML = `
            <div class="empty-state">
                <h3>Unable to Generate Report</h3>
                <p>${escapeHTML(error.message)}</p>
                <p>Check whether your backend is running.</p>
            </div>
        `;

        showMessage(
            "Backend connection failed. Please check your FastAPI server."
        );

    } finally {

        button.disabled = false;

        button.textContent = "Generate AI Report →";

    }

}


/* =========================================
   DISPLAY GENERATED REPORT
========================================= */

function displayReport(report) {

    currentReportId = report.id;

    $("result").innerHTML = `

        <div class="generated-report">

            <div class="report-header">

                <span class="section-tag">
                    ${escapeHTML(report.profession)}
                </span>

                <h2>${escapeHTML(report.title)}</h2>

                <p>${formatDate(report.date)}</p>

            </div>


            <div class="report-section">

                <h3>Executive Summary</h3>

                <p>
                    ${escapeHTML(report.summary || "No summary available.")}
                </p>

            </div>


            <div class="report-section">

                <h3>Key Details</h3>

                ${formatList(report.details)}

            </div>


            <div class="report-section">

                <h3>Observations / Findings</h3>

                ${formatList(report.findings)}

            </div>


            <div class="report-section">

                <h3>Issues</h3>

                ${formatList(report.issues)}

            </div>


            <div class="report-section">

                <h3>Next Actions</h3>

                ${formatList(report.nextActions)}

            </div>


            <div class="report-actions">

                <button
                    class="primary-btn"
                    onclick="printReport()"
                >
                    Print / Save PDF
                </button>

                <button
                    class="secondary-btn"
                    onclick="copyReport()"
                >
                    Copy Report
                </button>

                <button
                    class="secondary-btn"
                    onclick="openEditModal(${report.id})"
                >
                    Edit Report
                </button>

            </div>

        </div>

    `;

    $("generated").scrollIntoView({
        behavior: "smooth"
    });

}


/* =========================================
   VOICE TO TEXT RECORDING
========================================= */

function startRecording() {

    const SpeechRecognition =
        window.SpeechRecognition ||
        window.webkitSpeechRecognition;

    if (!SpeechRecognition) {

        showMessage(
            "Speech recognition is not supported. Try Google Chrome."
        );

        return;

    }

    if (isRecording) return;

    recognition = new SpeechRecognition();

    recognition.lang = "en-IN";

    recognition.continuous = true;

    recognition.interimResults = true;

    recognition.onstart = function () {

        isRecording = true;

        window.voiceReportUsed = true;

        $("startBtn").disabled = true;

        $("stopBtn").disabled = false;

        $("recordingStatus").textContent =
            "● Recording in progress...";

    };

    recognition.onresult = function (event) {

        let finalText = "";

        for (
            let i = event.resultIndex;
            i < event.results.length;
            i++
        ) {

            if (event.results[i].isFinal) {

                finalText +=
                    event.results[i][0].transcript + " ";

            }

        }

        if (finalText.trim()) {

            const box = $("transcript");

            box.value +=
                (box.value.trim() ? " " : "") +
                finalText.trim();

        }

    };

    recognition.onerror = function (event) {

        $("recordingStatus").textContent =
            "Recording error: " + event.error;

    };

    recognition.onend = function () {

        isRecording = false;

        $("startBtn").disabled = false;

        $("stopBtn").disabled = true;

        $("recordingStatus").textContent =
            "Recording stopped.";

    };

    try {

        recognition.start();

    } catch (error) {

        console.error(error);

        showMessage("Could not start recording.");

    }

}


function stopRecording() {

    if (recognition && isRecording) {

        recognition.stop();

    }

}


/* =========================================
   CALL RECORDING UPLOAD
========================================= */

async function uploadCallRecording() {

    const audioInput = $("callAudio");

    const uploadButton = $("uploadCallBtn");

    const status = $("uploadStatus");

    const file = audioInput.files[0];

    if (!file) {

        showMessage("Please select an audio recording first.");

        return;

    }

    const allowedTypes = [
        "audio/mpeg",
        "audio/mp3",
        "audio/wav",
        "audio/x-wav",
        "audio/mp4",
        "audio/ogg",
        "audio/webm",
        "audio/x-m4a"
    ];

    const extensionValid =
        /\.(mp3|wav|m4a|ogg|webm)$/i.test(file.name);

    if (!extensionValid) {

        showMessage(
            "Please upload MP3, WAV, M4A, OGG or WEBM audio."
        );

        return;

    }

    if (file.size > 25 * 1024 * 1024) {

        showMessage("File size must be below 25 MB.");

        return;

    }

    const formData = new FormData();

    formData.append("file", file);

    uploadButton.disabled = true;

    uploadButton.textContent = "Transcribing...";

    status.textContent =
        "AI is processing your recording. Please wait...";

    try {

        const response = await fetch(
            TRANSCRIBE_API_URL,
            {
                method: "POST",
                body: formData
            }
        );

        const data = await response.json();

        if (!response.ok) {

            throw new Error(
                data.detail || "Transcription failed."
            );

        }

        if (!data.transcript) {

            throw new Error("No transcript received from server.");

        }

        const transcriptBox = $("transcript");

        transcriptBox.value +=
            (transcriptBox.value.trim() ? "\n\n" : "") +
            data.transcript;

        window.voiceReportUsed = true;

        status.textContent =
            "✓ Transcription completed successfully!";

        status.style.color = "#159b78";

        transcriptBox.scrollIntoView({
            behavior: "smooth",
            block: "center"
        });

        showMessage(
            "Call transcription completed. Now generate your AI report."
        );

    } catch (error) {

        console.error("Upload error:", error);

        status.textContent =
            "Upload failed: " + error.message;

        status.style.color = "#e15d70";

    } finally {

        uploadButton.disabled = false;

        uploadButton.textContent =
            "Upload & Transcribe →";

    }

}


/* =========================================
   REPORT HISTORY
========================================= */

function showHistory() {

    const historyList = $("historyList");

    const search =
        $("searchReports").value.toLowerCase().trim();

    const filter =
        $("filterProfession").value;

    const filtered = reports.filter(report => {

        const matchesSearch = [

            report.title,
            report.profession,
            report.summary

        ].join(" ").toLowerCase().includes(search);

        const matchesProfession =
            filter === "All" ||
            report.profession === filter;

        return matchesSearch && matchesProfession;

    });

    if (filtered.length === 0) {

        historyList.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">▤</div>
                <h3>No Reports Found</h3>
                <p>Your reports will appear here.</p>
            </div>
        `;

        return;

    }

    historyList.innerHTML = filtered.map(report => `

        <div class="history-item">

            <div class="history-icon">▤</div>

            <div class="history-info">

                <h3>${escapeHTML(report.title)}</h3>

                <p>${escapeHTML(report.profession)}</p>

                <small>${formatDate(report.date)}</small>

            </div>

            <div class="history-actions">

                <button
                    class="secondary-btn"
                    onclick="viewReport(${report.id})"
                >
                    View
                </button>

                <button
                    class="secondary-btn"
                    onclick="openEditModal(${report.id})"
                >
                    Edit
                </button>

                <button
                    class="danger-btn"
                    onclick="deleteReport(${report.id})"
                >
                    Delete
                </button>

            </div>

        </div>

    `).join("");

}


/* =========================================
   VIEW HISTORY REPORT
========================================= */

function viewReport(id) {

    const report = reports.find(
        item => String(item.id) === String(id)
    );

    if (!report) return;

    displayReport(report);

}


/* =========================================
   DELETE REPORT
========================================= */

function deleteReport(id) {

    const confirmed = confirm(
        "Are you sure you want to delete this report?"
    );

    if (!confirmed) return;

    reports = reports.filter(
        report => String(report.id) !== String(id)
    );

    saveReports();

    refreshApplication();

    showMessage("Report deleted successfully.");

}


/* =========================================
   DELETE ALL REPORTS
========================================= */

function clearAllReports() {

    if (reports.length === 0) {

        showMessage("There are no reports to delete.");

        return;

    }

    const confirmed = confirm(
        "Are you sure you want to delete ALL saved reports?"
    );

    if (!confirmed) return;

    reports = [];

    saveReports();

    refreshApplication();

    $("result").innerHTML = `
        <div class="empty-state">
            <div class="empty-icon">✦</div>
            <h3>No Report Generated Yet</h3>
            <p>Your AI report will appear here.</p>
        </div>
    `;

    showMessage("All reports deleted.");

}


/* =========================================
   FOLLOW-UP MANAGEMENT
========================================= */

function showFollowups() {

    const followupList = $("followupList");

    const pending = reports.filter(report =>
        !report.followupCompleted &&
        report.nextActions.length > 0
    );

    if (pending.length === 0) {

        followupList.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">✓</div>
                <h3>All Caught Up</h3>
                <p>No pending follow-ups found.</p>
            </div>
        `;

        return;

    }

    followupList.innerHTML = pending.map(report => `

        <div class="followup-item">

            <h3>${escapeHTML(report.title)}</h3>

            <p>${escapeHTML(report.profession)}</p>

            ${formatList(report.nextActions)}

            <button
                class="primary-btn"
                onclick="completeFollowup(${report.id})"
            >
                Mark as Completed ✓
            </button>

        </div>

    `).join("");

}


function completeFollowup(id) {

    const report = reports.find(
        item => String(item.id) === String(id)
    );

    if (!report) return;

    report.followupCompleted = true;

    saveReports();

    refreshApplication();

    showMessage("Follow-up marked as completed.");

}


/* =========================================
   REPORT EDITING
========================================= */

function openEditModal(id) {

    const report = reports.find(
        item => String(item.id) === String(id)
    );

    if (!report) return;

    currentReportId = report.id;

    $("editReportId").value = report.id;

    $("editTitle").value = report.title;

    $("editProfession").value = report.profession;

    $("editSummary").value = report.summary;

    $("editDetails").value =
        report.details.join("\n");

    $("editFindings").value =
        report.findings.join("\n");

    $("editNextAction").value =
        report.nextActions.join("\n");

    $("editModal").style.display = "flex";

}


function closeEditModal() {

    $("editModal").style.display = "none";

}


function saveEditedReport() {

    const id = $("editReportId").value;

    const report = reports.find(
        item => String(item.id) === String(id)
    );

    if (!report) return;

    report.title =
        $("editTitle").value.trim() ||
        "Professional Report";

    report.profession =
        $("editProfession").value.trim();

    report.summary =
        $("editSummary").value.trim();

    report.details =
        $("editDetails").value
            .split("\n")
            .map(item => item.trim())
            .filter(Boolean);

    report.findings =
        $("editFindings").value
            .split("\n")
            .map(item => item.trim())
            .filter(Boolean);

    report.nextActions =
        $("editNextAction").value
            .split("\n")
            .map(item => item.trim())
            .filter(Boolean);

    saveReports();

    closeEditModal();

    refreshApplication();

    displayReport(report);

    showMessage("Report updated successfully.");

}


/* =========================================
   COPY REPORT
========================================= */

async function copyReport() {

    const report = reports.find(
        item => String(item.id) === String(currentReportId)
    );

    if (!report) return;

    const content = `

${report.title}

Profession: ${report.profession}

Date: ${formatDate(report.date)}

EXECUTIVE SUMMARY
${report.summary}

KEY DETAILS
${report.details.join("\n")}

OBSERVATIONS
${report.findings.join("\n")}

ISSUES
${report.issues.join("\n")}

NEXT ACTIONS
${report.nextActions.join("\n")}

    `;

    try {

        await navigator.clipboard.writeText(content);

        showMessage("Report copied successfully.");

    } catch (error) {

        showMessage("Unable to copy report.");

    }

}


/* =========================================
   PRINT REPORT
========================================= */

function printReport() {

    window.print();

}


/* =========================================
   CHARTS
========================================= */

function updateCharts() {

    if (!window.Chart) return;

    const reportCanvas = $("reportChart");

    const professionCanvas = $("professionChart");

    if (!reportCanvas || !professionCanvas) return;


    /* REPORT ACTIVITY */

    const lastSevenDays = [];

    const dailyCounts = [];

    for (let i = 6; i >= 0; i--) {

        const date = new Date();

        date.setDate(date.getDate() - i);

        lastSevenDays.push(
            date.toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short"
            })
        );

        dailyCounts.push(
            reports.filter(report =>
                new Date(report.date).toDateString() ===
                date.toDateString()
            ).length
        );

    }

    if (reportChart) {
        reportChart.destroy();
    }

    reportChart = new Chart(reportCanvas, {

        type: "bar",

        data: {

            labels: lastSevenDays,

            datasets: [{

                label: "Reports",

                data: dailyCounts,

                backgroundColor: "#6759e8",

                borderRadius: 8

            }]

        },

        options: {

            responsive: true,

            maintainAspectRatio: false,

            plugins: {

                legend: {
                    display: false
                }

            },

            scales: {

                y: {
                    beginAtZero: true,
                    ticks: {
                        precision: 0
                    }
                }

            }

        }

    });


    /* PROFESSION DISTRIBUTION */

    const professionCounts = {};

    reports.forEach(report => {

        professionCounts[report.profession] =
            (professionCounts[report.profession] || 0) + 1;

    });

    const labels = Object.keys(professionCounts);

    const values = Object.values(professionCounts);

    if (professionChart) {
        professionChart.destroy();
    }

    professionChart = new Chart(professionCanvas, {

        type: "doughnut",

        data: {

            labels: labels.length ? labels : ["No reports"],

            datasets: [{

                data: values.length ? values : [1],

                backgroundColor: [
                    "#6759e8",
                    "#4f8df7",
                    "#31b58c",
                    "#f4a34f",
                    "#e76578",
                    "#9272ed",
                    "#44b7bd",
                    "#9298aa"
                ],

                borderWidth: 0

            }]

        },

        options: {

            responsive: true,

            maintainAspectRatio: false,

            plugins: {

                legend: {
                    position: "bottom"
                }

            }

        }

    });

}


/* =========================================
   MOBILE SIDEBAR
========================================= */

function setupNavigation() {

    const menuButton = $("menuToggle");

    const sidebar = document.querySelector(".sidebar");

    if (menuButton && sidebar) {

        menuButton.addEventListener("click", function () {

            sidebar.classList.toggle("active");

        });

    }

    document.querySelectorAll(".sidebar-nav a").forEach(link => {

        link.addEventListener("click", function () {

            document.querySelectorAll(".sidebar-nav a").forEach(item => {
                item.classList.remove("active");
            });

            this.classList.add("active");

            if (sidebar) {
                sidebar.classList.remove("active");
            }

        });

    });

}


/* =========================================
   REFRESH APPLICATION
========================================= */

function refreshApplication() {

    updateDashboard();

    showHistory();

    showFollowups();

    updateCharts();

}


/* =========================================
   INITIALIZE APPLICATION
========================================= */

document.addEventListener("DOMContentLoaded", function () {

    loadReports();

    updateCurrentDate();

    setupNavigation();

    refreshApplication();


    // Close modal when clicking outside

    $("editModal").addEventListener("click", function (event) {

        if (event.target === $("editModal")) {
            closeEditModal();
        }

    });


    // Escape key closes edit modal

    document.addEventListener("keydown", function (event) {

        if (event.key === "Escape") {
            closeEditModal();
        }

    });


    console.log("VoiceReport AI initialized successfully.");

});
