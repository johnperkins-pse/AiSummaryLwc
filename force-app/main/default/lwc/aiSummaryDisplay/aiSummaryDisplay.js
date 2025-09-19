// import standard js modules
import { LightningElement, api, wire } from 'lwc';
import { getRecord, getFieldValue } from 'lightning/uiRecordApi';
import { CurrentPageReference } from 'lightning/navigation';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import { refreshApex } from '@salesforce/apex';

// import Apex methods to start and monitor callout
import startCallout from '@salesforce/apex/AiSummaryGetter.startCallout';
import getJobStatus from '@salesforce/apex/AiSummaryGetter.getJobStatus';

// import Account fields to query from Account record
import ACCOUNT_NAME from '@salesforce/schema/Account.Name';
import ACCOUNT_SUMMARY from '@salesforce/schema/Account.AI_Summary__c';
import LAST_UPDATED from '@salesforce/schema/Account.Summary_Last_Updated_Date__c'

const FIELDS = [ACCOUNT_NAME, ACCOUNT_SUMMARY, LAST_UPDATED];

export default class AiSummaryDisplay extends LightningElement {
  @api recordId;
  isLoading = false;
  pollHandle;
  wiredAccount; // store the wire result for refreshApex

  static POLL_INTERVAL_MS = 2000;
  static MAX_POLL_MS = 120000; // stop after 2 minutes (match callout timeout)

  // wiring CurrentPageReference probably not necessary, but 
  // helps to have as backup for the automatic recordId pull
  @wire(CurrentPageReference)
  setPageRef(pr) {
    if (!this.recordId && pr?.attributes?.recordId) {
      this.recordId = pr.attributes.recordId;
    }
  }

  // query the Account that user is looking at using the fields we imported previously
  @wire(getRecord, { recordId: '$recordId', fields: FIELDS })
  wiredAccountWire(result) {
    this.wiredAccount = result;
  }

  // getters for the fields and constructions, pulled through into the markup
  get accName() {
    return getFieldValue(this.wiredAccount?.data, ACCOUNT_NAME);
  }
  get aiSummary() {
    return getFieldValue(this.wiredAccount?.data, ACCOUNT_SUMMARY);
  }
  get cardTitle() {
    return `AI Summary for ${this.accName ?? ''}`;
  }
  get updatedDate() {
    return getFieldValue(this.wiredAccount?.data, LAST_UPDATED);
  }

  // when the user navigates away from the page, release the connection to the page
  // if there's still a callout in progress.
  disconnectedCallback() {
    if (this.pollHandle) {
      clearInterval(this.pollHandle);
      this.pollHandle = null;
    }
  }

  // starts the callout and polling for completion
  async handleClick() {
    if (!this.recordId) { // should never happen, but a good guard to have
      return;
    }

    this.isLoading = true; // starts the spinner
    try {
      const jobId = await startCallout({ accName: this.accName, accId: this.recordId }); // starts the callout
      this.startPolling(jobId); // starts polling the job that was just started
    } catch (e) {
      this.isLoading = false;
      const event = new ShowToastEvent({
            title: 'Error',
            message: 'Error starting summary: ', 
            detail: e,
            variant: 'error',
            duration: 10000
          });
    }
  }

  // awaits the Async Apex Job for up to 120000 milliseconds (MAX_POLL_MS), 
  // polling it every 2000 milliseconds (POLL_INTERVAL_MS)
  startPolling(jobId) {
    const deadline = Date.now() + this.constructor.MAX_POLL_MS;

    this.pollHandle = setInterval(async () => {
      try {
        const res = await getJobStatus({ jobId });
        const status = res?.status;

        if (status === 'Completed') { // if the status is "Completed", success
          clearInterval(this.pollHandle);
          this.pollHandle = null;

          await refreshApex(this.wiredAccount);
          this.isLoading = false;
          const event = new ShowToastEvent({
            title: 'Success!',
            message: 'Summary ready. Check the AI Summary field.',
            variant: 'success',
            duration: 10000
          });
          this.dispatchEvent(event);
        } else if (status === 'Failed' || status === 'Aborted') { // if the status is "Failed" or "Aborted", alert the user
          clearInterval(this.pollHandle);
          this.pollHandle = null;

          this.isLoading = false;
          const event = new ShowToastEvent({
            title: 'Error',
            message: 'Callout Failed or Aborted.',
            variant: 'error',
            duration: 10000
          });
          this.dispatchEvent(event);
        } else if (Date.now() >= deadline) { // if the callout has run longer than 120000 milliseconds, quit waiting and alert the user
          clearInterval(this.pollHandle);
          this.pollHandle = null;

          this.isLoading = false;
          const event = new ShowToastEvent({
            title: 'Error',
            message: 'Callout timed out.',
            variant: 'error',
            duration: 10000
          });
          this.dispatchEvent(event);
        }
        else { // if it's something else, keep the loading visual
          this.isLoading = true;
        }
      } catch (e) { // catch exceptions here
        clearInterval(this.pollHandle);
        this.pollHandle = null;
        this.isLoading = false;
        const event = new ShowToastEvent({
            title: 'Error',
            message: 'Exception caught.',
            detail: e,
            variant: 'error',
            duration: 10000
          });
          this.dispatchEvent(event);
      }
    }, this.constructor.POLL_INTERVAL_MS);
  }
}
