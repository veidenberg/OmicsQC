import React, { useState, useEffect } from 'react'
import { FaEye } from "react-icons/fa";
import { useNavigate } from 'react-router-dom';

import { getCompletedTasks } from '../services/apiservice';
import { useNotifications } from '../auth/NotificationContext';

function InferenceResultsLibrary() {
  const [dataLoading, setDataLoading] = useState(true)
  const [sort, setSort] = useState({ keyToSort: 'createdAt', direction: 'desc' });
  const [completedTasksList, setCompletedTasksList] = useState([])
  const navigate = useNavigate();
  const { unviewedCount } = useNotifications();

  useEffect(() => {
    document.title = "Inference Results";
  }, []);

  useEffect(() => {
    // refetch the task list whenever the unviewed count changes (also runs on mount)
    getCompletedTaskList();
  }, [unviewedCount]);

  async function getCompletedTaskList() {
    try {
      const req = await getCompletedTasks()
      if (req.success) {
        setCompletedTasksList(req.data)
      } else {
        console.log('Error fetching task data:', req);
      }
    } catch (error) {
      console.log('Error fetching task data:', error);
    } finally {
      setDataLoading(false)
    }
  }

  function getNestedValue(obj, path) {
    return path.split('.').reduce((acc, key) => acc?.[key], obj);
  }

  function handleHeaderClick(header) {
    setSort({
      keyToSort: header.key,
      direction: header.key === sort.keyToSort ? (sort.direction === 'asc' ? 'desc' : 'asc') : 'desc'
    });
  }

  function sanitizeUrl(url) {
    return url.toLowerCase().replace(/\s+/g, '-');
  }

  function handleViewInferenceResults(taskId, modelName, modelVersion, inputFileName) {
    const urlSafeTitle = sanitizeUrl(taskId)
    navigate(`/results/${urlSafeTitle}`, {
      state: { modelName, modelVersion, taskId, inputFileName }
    });
  }

  function getStep(task, operation) {
    return task.executionPlan?.find(step => step.operation === operation)
  }

  function getSortedArray(arrayToSort) {
    const { keyToSort, direction } = sort;
    return [...arrayToSort].sort((a, b) => {
      const valA = getNestedValue(a, keyToSort);
      const valB = getNestedValue(b, keyToSort);
      if (valA === valB) return 0;
      if (valA == null) return 1;
      if (valB == null) return -1;
      return direction === 'asc' ? (valA > valB ? 1 : -1) : (valA < valB ? 1 : -1);
    });
  }

  if (dataLoading) {
    return (
      <div className='main-theme-dark main-single-page-container'>
        <div className='main-theme-light main-single-component-centered rounded-5 overflow-auto d-flex align-items-center justify-content-center'>
          Loading data...
        </div>
      </div>
    )
  }

  return (
    <div className='main-theme-dark main-single-page-container'>
      <div className='main-theme-light main-single-component-centered rounded-5 overflow-auto'>
        <div className='pt-3 content-controller'>
          <table className='table table-hover mx-auto text-center table-custom' style={{ width: '98%' }}>
            <thead>
              <tr>
                <th onClick={() => handleHeaderClick({ key: '_id' })} style={{ cursor: 'pointer' }}>
                  # {sort.keyToSort === '_id' && (<i className={`ms-2 bi ${sort.direction === 'asc' ? 'bi-caret-down-fill' : 'bi-caret-up-fill'}`}></i>)}
                </th>
                <th>Filename</th>
                <th onClick={() => handleHeaderClick({ key: 'createdAt' })} style={{ cursor: 'pointer' }}>
                  Submitted At {sort.keyToSort === 'createdAt' && (<i className={`ms-2 bi ${sort.direction === 'asc' ? 'bi-caret-down-fill' : 'bi-caret-up-fill'}`}></i>)}
                </th>
                <th onClick={() => handleHeaderClick({ key: 'params.phases.0.tasks.0.model' })} style={{ cursor: 'pointer' }}>
                  Model {sort.keyToSort === 'params.phases.0.tasks.0.model' && (<i className={`ms-2 bi ${sort.direction === 'asc' ? 'bi-caret-down-fill' : 'bi-caret-up-fill'}`}></i>)}
                </th>
                <th>Version</th>
                <th onClick={() => handleHeaderClick({ key: 'params.input.0.type' })} style={{ cursor: 'pointer' }}>
                  Input Type {sort.keyToSort === 'params.input.0.type' && (<i className={`ms-2 bi ${sort.direction === 'asc' ? 'bi-caret-down-fill' : 'bi-caret-up-fill'}`}></i>)}
                </th>
                <th>File Type</th>
                <th onClick={() => handleHeaderClick({ key: 'status' })} style={{ cursor: 'pointer' }}>
                  Status {sort.keyToSort === 'status' && (<i className={`ms-2 bi ${sort.direction === 'asc' ? 'bi-caret-down-fill' : 'bi-caret-up-fill'}`}></i>)}
                </th>
                <th onClick={() => handleHeaderClick({ key: 'viewed' })} style={{ cursor: 'pointer' }}>
                  Viewed {sort.keyToSort === 'viewed' && (<i className={`ms-2 bi ${sort.direction === 'asc' ? 'bi-caret-down-fill' : 'bi-caret-up-fill'}`}></i>)}
                </th>
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              {getSortedArray(completedTasksList ?? []).map((task, i) => {
                const inferenceStep = getStep(task, 'inference')
                const validationStep = getStep(task, 'validate')
                const inputFile = validationStep?.inputs?.[0]
                const isCompleted = String(task.status || '').toLowerCase() === 'completed'
                return (
                  <tr key={task._id ?? task.tasklistId ?? i}>
                    <td>{i + 1}</td>
                    <td>{inputFile?.originalName ?? '-'}</td>
                    <td>{task.createdAt ? new Date(task.createdAt).toLocaleString('en-GB') : ''}</td>
                    <td>{inferenceStep?.model ?? '-'}</td>
                    <td>{inferenceStep?.modelVersion ?? '-'}</td>
                    <td>{inputFile?.contentType ?? '-'}</td>
                    <td>{inputFile?.originalName?.split('.').pop() ?? '-'}</td>
                    <td>{task.status}</td>
                    <td>{isCompleted ? (task.viewed ? 'Yes' : 'No') : '-'}</td>
                    <td>
                      {isCompleted ? (
                        <button
                          className="btn btn-projectcolored btn-sm"
                          onClick={() => handleViewInferenceResults(
                            task.tasklistId,
                            inferenceStep?.model,
                            inferenceStep?.modelVersion,
                            inputFile?.originalName
                          )}
                        >
                          <FaEye />
                        </button>
                      ) : '-'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export default InferenceResultsLibrary
