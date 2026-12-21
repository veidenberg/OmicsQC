import keycloak from '../auth/keycloackConfig';

const API_URL = import.meta.env.VITE_API_URL;
const API_URL_EXPRESS = import.meta.env.VITE_API_EXPRESS_URL
const postUserFeedbackURL = import.meta.env.VITE_API_EXPRESS_FEEDBACK_POST

// Is this error handling? [butterfly meme] srs gotta clean this up at some point. Yes it is, it's clean now
//Try catch everywhere, error responses, handle error responses gracefully in the front end

import createRequest from './APIRequestBuilder'
// INPUT: PATH, METHOD, BODY, HEADERS 
// DEFAULTS: (GET, null, application/json) credentials: include
// Path is mandatory and bare minimum  
const baseAPI = createRequest(API_URL_EXPRESS)

const unwrapNestedApiResponse = (response) => {
    const nestedResponse = response?.data
    const isNestedApiResponse =
        nestedResponse &&
        typeof nestedResponse === 'object' &&
        !Array.isArray(nestedResponse) &&
        typeof nestedResponse.success === 'boolean' &&
        Object.prototype.hasOwnProperty.call(nestedResponse, 'data')

    if (!isNestedApiResponse) return response

    return {
        ...response,
        success: response.success && nestedResponse.success,
        message: nestedResponse.message || response.message,
        data: nestedResponse.data,
        error: nestedResponse.error ?? response.error,
    }
}

export const getAllModels = async () =>
    unwrapNestedApiResponse(await baseAPI('/models/store'))

export const getModelDisplayImage = (modelName,modelVersion) => baseAPI(`/models/store/image/${modelName}/${modelVersion}`)

export const getExtendedModelMetadata = async (id,version) =>
    unwrapNestedApiResponse(await baseAPI(`/models/${id}/${version}`))

export const submitInferenceTask = (taskData) => baseAPI('/inference/task/submit', 'POST', taskData)

export const getUnviewedTasks = () => baseAPI('/inference/task/unviewed')

export const getCompletedTasks = () => baseAPI('/inference/task/completed')

export const getInferenceResults = (taskId) => baseAPI(`/inference/task/results/inference/${taskId}`)

export const getxAIResults = (taskId) => baseAPI(`/inference/task/results/xai/${taskId}`)

export const submitUserFeedback = (feedbackText) => baseAPI(postUserFeedbackURL, 'POST', { feedbackText })

export const getUserFeedback = () => baseAPI(postUserFeedbackURL, 'GET')

export const signupRequest = (newUserDetails) => baseAPI('/auth/signup', 'POST', newUserDetails)

export const loginRequest = (loginData) => baseAPI('/auth/login', 'POST', loginData)

export const logoutRequest = () => baseAPI('/auth/logout', 'POST', {})

export const pingAuthMe = () => baseAPI('/auth/me')

export const getExternalTools = () => baseAPI('/external-tools/all')

//Checked
// export async function signupRequest(username, email, password, name, surname, role, country) {
//     let outObj = {
//         "username": username, "email": email,
//         "password": password, "firstname": name, "lastname": surname, "roles": [role], "country": country
//     }
//     console.log('signup data', outObj)
//     const res = await fetch(API_URL_EXPRESS + signupURLExpress, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(outObj) })
//     outObj = {}
//     let parsedRes = await res.json()
//     return parsedRes
// }



// export async function pingAuthMe() {
//     const res = await fetch(API_URL_EXPRESS + meURLExpress, { method: "GET", credentials: 'include' })
//     const jsonRes = await res.json()
//     return jsonRes
// }

// export default async function loginRequest(username, password) {

//     let outObj = { "username": username, "password": password }
//     const res = await fetch(API_URL_EXPRESS + loginURLExpress, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(outObj) })
//     let parsedRes = await res.json();
//     return parsedRes
// }



// export async function logoutRequest() {
//     try {
//         await fetch(API_URL_EXPRESS + logoutURLExpress, {
//             method: 'POST',
//             credentials: 'include', // ensure cookies are sent
//         });
//     } catch (err) {
//         console.error('Logout request failed', err);
//     }
// }

// export async function getModelDisplayImage(modelName,modelVersion){
//     const req = await fetch(`https://visualisation.cvdlink-project.eu/api/v1/models/${modelName}/${modelVersion}/image`)
//    // return req.blob().then(blob => URL.createObjectURL(blob)).catch(error => {return null})
//     return `https://visualisation.cvdlink-project.eu/api/v1/models/${modelName}/${modelVersion}/image`
// }

export async function downloadModel(modelId, version) {
    try {
        const baseURL = API_URL_EXPRESS
        const DEV_BYPASS_AUTH = import.meta.env.VITE_DEV_BYPASS_AUTH
        if (!DEV_BYPASS_AUTH) {
            await keycloak.updateToken(30)
        }

        const res = await fetch(`${baseURL}models/${modelId}/${version}/download`, {
            headers: {
                'Authorization': `Bearer ${keycloak.token}`,
            },
        })

        if (!res.ok) {
            throw new Error(`Download failed: ${res.status}`)
        }
        const blob = await res.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `${modelId}-v${version}.zip`
        document.body.appendChild(a)
        a.click()
        a.remove()
        window.URL.revokeObjectURL(url)
    } catch (error) {
        console.log(error)
        return
    }

}

// ==================== Models ====================
/**
 * Get list of available models
 * 
 * Example Response (200):
 * [
 *   {
 *     "name": "ecg-classifier",
 *     "version": "v1.0",
 *     "description": "ECG classification model for arrhythmia detection",
 *     "creation_timestamp": 1234567890,
 *     "author": "Dr. Smith",
 *     "author_contact": "smith@example.com",
 *     "input_signature": "ecg_signal[1,5000]",
 *     "output_signature": "predictions[1,10]",
 *     "model_size_bytes": 52428800,
 *     "input_type": "float32",
 *     "output_type": "float32",
 *     "metrics": {
 *       "accuracy": 0.95,
 *       "f1_score": 0.93
 *     },
 *     "publication_links": ["https://doi.org/10.1234/example"],
 *     "dataset": "MIT-BIH Arrhythmia Database",
 *     "icd_code": "I49.9"
 *   }
 * ]
 */
export async function getModels() {
    try {
        const res = await fetch(`${API_BASE_URL}/api/generator/v1/models`, {
            method: 'GET',
            credentials: 'include'
        });
        const resjson = await res.json();
        return resjson;
    } catch (error) {
        console.log(error);
        return false;
    }
}
// ==================== Download Models ====================
/**
 * Download a specific model
 * 
 * @param {string} modelId - The model identifier
 * @param {string} version - The model version
 * 
 * Example Response (200):
 * {
 *   // Binary model data or download URL
 * }
 * 
 * Error Response (422):
 * {
 *   "detail": [
 *     {
 *       "loc": ["path", "model_id"],
 *       "msg": "field required",
 *       "type": "value_error.missing"
 *     }
 *   ]
 * }
 */
// export async function downloadModel(modelId, version) {
//     try {
//         const res = await fetch(`${API_BASE_URL}/api/generator/v1/models/${modelId}/${version}/download`, {
//             method: 'GET',
//             credentials: 'include'
//         });
//         const resjson = await res.json();
//         return resjson;
//     } catch (error) {
//         console.log(error);
//         return false;
//     }
// }

// ==================== Inference ====================
/**
 * Submit a tasklist for inference processing
 * 
 * @param {object} tasklistData - The tasklist data containing input and phases
 * 
 * Request Body Example:
 * {
 *   "input": [
 *     {
 *       "name": "ecg_data",
 *       "type": "float32",
 *       "shape": [1, 5000],
 *       "data": [0.1, 0.2, 0.3, ...]
 *     }
 *   ],
 *   "phases": [
 *     {
 *       "id": 1,
 *       "tasks": [
 *         {
 *           "id": "task-1",
 *           "model": "ecg-classifier",
 *           "version": "v1.0",
 *           "input": ["ecg_data"],
 *           "output": ["predictions"]
 *         }
 *       ]
 *     }
 *   ]
 * }
 * 
 * Example Response (202 - Accepted):
 * {
 *   "message": "Tasklist accepted for processing",
 *   "tasklist_id": "550e8400-e29b-41d4-a716-446655440000",
 *   "status_url": "/api/inference/v1/tasklist/550e8400-e29b-41d4-a716-446655440000"
 * }
 * 
 * Error Response (422):
 * {
 *   "detail": [
 *     {
 *       "loc": ["body", "input"],
 *       "msg": "field required",
 *       "type": "value_error.missing"
 *     }
 *   ]
 * }
 */
export async function processTasklist(tasklistData) {
    try {
        const res = await fetch(`${API_BASE_URL}/api/inference/v1/tasklist`, {
            method: 'POST',
            credentials: 'include',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(tasklistData)
        });
        const resjson = await res.json();
        return resjson;
    } catch (error) {
        console.log(error);
        return false;
    }
}
// ==================== Tasklist Status ====================
/**
 * Get the status of a submitted tasklist
 * 
 * @param {string} tasklistId - The tasklist identifier (UUID)
 * 
 * Example Response (200 - Success):
 * {
 *   "tasklist_id": "550e8400-e29b-41d4-a716-446655440000",
 *   "status": "completed",  // "created" | "processing" | "completed" | "failed"
 *   "results": [
 *     {
 *       "task_id": "task-1",
 *       "status": "ok",  // "ok" | "failed"
 *       "output": {
 *         "predictions": {
 *           "class": "normal_sinus_rhythm",
 *           "confidence": 0.98,
 *           "probabilities": [0.98, 0.01, 0.01, ...]
 *         }
 *       }
 *     }
 *   ]
 * }
 * 
 * Example Response (200 - Failed Task):
 * {
 *   "tasklist_id": "550e8400-e29b-41d4-a716-446655440000",
 *   "status": "completed",
 *   "results": [
 *     {
 *       "task_id": "task-1",
 *       "status": "failed",
 *       "output": {
 *         "error": "Model inference failed: Invalid input shape"
 *       }
 *     }
 *   ]
 * }
 * 
 * Error Response (404):
 * {
 *   "detail": "Task id not found"
 * }
 * 
 * Error Response (422):
 * {
 *   "detail": [
 *     {
 *       "loc": ["path", "tasklist_id"],
 *       "msg": "value is not a valid uuid",
 *       "type": "type_error.uuid"
 *     }
 *   ]
 * }
 */
export async function getTasklistStatus(tasklistId) {
    try {
        const res = await fetch(`${API_BASE_URL}/api/inference/v1/tasklist/${tasklistId}`, {
            method: 'GET',
            credentials: 'include'
        });
        const resjson = await res.json();
        return resjson;
    } catch (error) {
        console.log(error);
        return false;
    }
}



// Get all models
// const models = await getModels();
// // Download a specific model
// const modelData = await downloadModel('model-123', 'v1.0');
// const taskResponse = await processTasklist(tasklistData);
// // Check tasklist status
// const status = await getTasklistStatus(taskResponse.tasklist_id);
// // Submit a tasklist for inference
// const tasklistData = {
//     input: [
//         {
//             name: "ecg_data",
//             type: "float32",
//             shape: [1, 5000],
//             data: [0.1, 0.2, 0.3], // Your data here
//         }
//     ],
//     phases: [
//         {
//             id: 1,
//             tasks: [
//                 {
//                     id: "task-1",
//                     model: "ecg-classifier",
//                     version: "v1.0",
//                     input: ["ecg_data"],
//                     output: ["predictions"]
//                 }
//             ]
//         }
//     ]
// };
