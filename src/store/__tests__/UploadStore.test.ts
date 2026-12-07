import { UploadStepState, useUploadStore } from '../UploadStore';

const state = () => useUploadStore.getState();

describe('UploadStore', () => {
  beforeEach(() => {
    state().reset();
  });

  it('starts with every step ready and nothing started', () => {
    expect(state()).toMatchObject({
      documentUploadState: UploadStepState.READY,
      errorMessage: undefined,
      finishSessionState: UploadStepState.READY,
      isAbortRequested: false,
      isAborted: false,
      isFinished: false,
      isStarted: false,
      preparingDocumentState: UploadStepState.READY,
      startingSessionState: UploadStepState.READY,
    });
  });

  it('moves through every step of a successful upload', () => {
    state().startPreparingDocuments();
    expect(state()).toMatchObject({ isStarted: true, preparingDocumentState: UploadStepState.BUSY });

    state().startUploadSession();
    expect(state()).toMatchObject({
      preparingDocumentState: UploadStepState.SUCCESS,
      startingSessionState: UploadStepState.BUSY,
    });

    state().startUploadingDocuments();
    expect(state()).toMatchObject({
      documentUploadState: UploadStepState.BUSY,
      startingSessionState: UploadStepState.SUCCESS,
    });

    state().startFinalizingSession();
    expect(state()).toMatchObject({
      documentUploadState: UploadStepState.SUCCESS,
      finishSessionState: UploadStepState.BUSY,
    });

    state().setUploadSucceededState();
    expect(state()).toMatchObject({
      errorMessage: undefined,
      finishSessionState: UploadStepState.SUCCESS,
      isAborted: false,
      isFinished: true,
      isStarted: false,
    });
  });

  it.each([
    ['failPreparingDocuments', 'preparingDocumentState'],
    ['failStartingUploadSession', 'startingSessionState'],
    ['failUploadingDocuments', 'documentUploadState'],
  ] as const)('%s marks %s as failed and keeps the message', (action, stepKey) => {
    state().startPreparingDocuments();
    state()[action]('Upload failed', false);

    expect(state()[stepKey]).toBe(UploadStepState.ERROR);
    expect(state()).toMatchObject({
      errorMessage: 'Upload failed',
      isAborted: false,
      isFinished: true,
      isStarted: false,
    });
  });

  it('records a user abort as aborted', () => {
    state().startPreparingDocuments();
    state().setIsAbortRequested(true);
    state().failUploadingDocuments('Cancelled', true);

    expect(state()).toMatchObject({ isAbortRequested: false, isAborted: true });
  });

  it('marks the final step as failed when finalizing fails', () => {
    state().failFinalizingSession('Could not finish');

    expect(state()).toMatchObject({
      errorMessage: 'Could not finish',
      finishSessionState: UploadStepState.ERROR,
      isAborted: false,
      isFinished: true,
    });
  });

  it('reset clears a finished upload', () => {
    state().failUploadingDocuments('Upload failed', true);
    state().reset();

    expect(state()).toMatchObject({
      documentUploadState: UploadStepState.READY,
      errorMessage: undefined,
      isAborted: false,
      isFinished: false,
    });
  });
});
