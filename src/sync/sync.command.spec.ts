import { SyncCommand } from './sync.command';

describe('SyncCommand', () => {
  it('reintenta cuando Siigo responde con 429 o 503', async () => {
    const affiliationsRepository = {
      findPendingAffiliations: jest.fn().mockResolvedValue([
        {
          affiliationId: 1,
          documentNumber: '12345678',
          fullName: 'Juan Pérez',
        },
      ]),
      markAsSuccess: jest.fn().mockResolvedValue(undefined),
      markAsError: jest.fn().mockResolvedValue(undefined),
    };

    const siigoCustomers = {
      findByDocumentNumber: jest
        .fn()
        .mockRejectedValueOnce(
          Object.assign(new Error('Request failed with status code 429'), {
            response: { status: 429 },
          }),
        )
        .mockRejectedValueOnce(
          Object.assign(new Error('Request failed with status code 503'), {
            response: { status: 503 },
          }),
        )
        .mockResolvedValueOnce({ status: 'found', siigoId: 'siigo-1' }),
    };

    const reportWriter = {
      write: jest.fn().mockReturnValue('/tmp/report.csv'),
    };

    jest.spyOn(global, 'setTimeout').mockImplementation(((callback: TimerHandler) => {
      if (typeof callback === 'function') {
        callback();
      }
      return 0 as unknown as NodeJS.Timeout;
    }) as typeof setTimeout);

    const command = new SyncCommand(
      affiliationsRepository as any,
      siigoCustomers as any,
      reportWriter as any,
    );

    await command.run();

    expect(siigoCustomers.findByDocumentNumber).toHaveBeenCalledTimes(3);
    expect(affiliationsRepository.markAsSuccess).toHaveBeenCalledWith(1, 'siigo-1');
    expect(affiliationsRepository.markAsError).not.toHaveBeenCalled();

    jest.restoreAllMocks();
  });
});
