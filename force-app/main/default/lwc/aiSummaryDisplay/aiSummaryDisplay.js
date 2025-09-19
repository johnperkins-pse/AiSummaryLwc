// aiSummaryDisplay.js
import { LightningElement, api, wire } from 'lwc';
import { getRecord, getFieldValue } from 'lightning/uiRecordApi';
import { CurrentPageReference } from 'lightning/navigation';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import { refreshApex } from '@salesforce/apex';

import startCallout from '@salesforce/apex/AiSummaryGetter.startCallout';
import getJobStatus from '@salesforce/apex/AiSummaryGetter.getJobStatus';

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

  @wire(CurrentPageReference)
  setPageRef(pr) {
    if (!this.recordId && pr?.attributes?.recordId) {
      this.recordId = pr.attributes.recordId;
    }
  }

  @wire(getRecord, { recordId: '$recordId', fields: FIELDS })
  wiredAccountWire(result) {
    this.wiredAccount = result;
    // console.log('#### WIREDACCOUNT: ', this.wiredAccount);
  }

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
  get lastModifiedDate() {
    // console.log('#### LAST MODIFIED DATETIME: ', this.updatedDate);
    return `Summary Last Updated: ${this.updatedDate ?? ''}`;
  }

  disconnectedCallback() {
    if (this.pollHandle) {
      clearInterval(this.pollHandle);
      this.pollHandle = null;
    }
  }

  async handleClick() {
    if (!this.recordId) {
      this.toast('No record', 'Record Id not found.', 'error');
      return;
    }

    this.isLoading = true;
    try {
      const jobId = await startCallout({ accName: this.accName, accId: this.recordId });
      this.startPolling(jobId);
    } catch (e) {
      this.isLoading = false;
      this.toast('Error starting summary', e, 'error');
    }
  }

  startPolling(jobId) {
    const deadline = Date.now() + this.constructor.MAX_POLL_MS;

    this.pollHandle = setInterval(async () => {
      try {
        const res = await getJobStatus({ jobId });
        const status = res?.status;

        if (status === 'Completed') {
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
        } else if (status === 'Failed' || status === 'Aborted') {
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
        } else if (Date.now() >= deadline) {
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
        else {
          this.isLoading = true;
        }
      } catch (e) {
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
