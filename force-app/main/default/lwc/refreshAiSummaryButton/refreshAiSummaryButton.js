import { LightningElement } from 'lwc';

export default class RefreshAiSummaryButton extends LightningElement {

    handleClick(e) { // when the button is clicked, dispatch a custom event called "refresh" to tell the parent component what to do
        const refreshEvent = new CustomEvent('refresh');
        this.dispatchEvent(refreshEvent);
    }
}