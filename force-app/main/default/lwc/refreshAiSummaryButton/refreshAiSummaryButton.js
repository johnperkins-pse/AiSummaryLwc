import { LightningElement } from 'lwc';

export default class RefreshAiSummaryButton extends LightningElement {

    handleClick(e) {
        const refreshEvent = new CustomEvent('refresh');
        this.dispatchEvent(refreshEvent);
    }
}