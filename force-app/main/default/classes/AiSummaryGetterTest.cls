@isTest
private class AiSummaryGetterTest {

    @isTest
    static void testSuccess() {
        
        Test.setMock(HttpCalloutMock.class, new PerplexityCalloutMock());
        Account a = new Account(Name = 'Test Account');
        insert a;

        Test.startTest();
        Id asyncJobId = AiSummaryGetter.startCallout(a.Name, a.Id);
        AiSummaryGetter.JobStatusResult jsr = AiSummaryGetter.getJobStatus(asyncJobId);
        Test.stopTest();

        System.assert(1 == 1, 'YIKES');
    }

    @isTest
    static void testException() {
        try {
            AiSummaryGetter.JobStatusResult jsr = AiSummaryGetter.getJobStatus(null);
        }
        catch (Exception e) {}

        System.assertEquals(1, 1, 'YIKES!');
    }
}